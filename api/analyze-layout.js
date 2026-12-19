// Vercel serverless function: reads an uploaded floor-plan photo with Gemini's vision +
// structured output and returns a simplified rectangular room layout as JSON. The Gemini API key
// never reaches the browser — this endpoint is the only thing that calls Google.
import { GoogleGenAI } from '@google/genai'
import { createRateLimiter } from './_rateLimit.js'

// at most this many photo imports per person per hour (each one spends the Gemini quota)
const limiter = createRateLimiter({ limit: 10, windowMs: 60 * 60 * 1000 })

// Vercel Node function config — vision + structured-output calls can take a while
export const config = {
  maxDuration: 60,
}

// established model with a more generous free-tier quota than newer flagship releases —
// good enough for a best-effort layout sketch from a photo
const MODEL = 'gemini-2.5-flash'
const MAX_BASE64_LENGTH = 4_000_000 // ~3MB decoded — headroom for the larger 1800px resize

const SYSTEM_PROMPT = `You are reading a photo of a home floor plan (a sketch, blueprint, or \
photographed diagram) and converting it into a simplified 2D layout.

Rules:
- Model every distinct room as an axis-aligned rectangle: {name, x, y, width, height}, all in meters.
- (x, y) is the room's top-left corner in one shared coordinate plane, y increasing downward — the \
same orientation the floor plan is drawn in.
- Rooms must not overlap. Rooms that are adjacent in the photo must share that exact edge in your \
output — their coordinates must line up with zero gap and zero overlap between them, not just be \
close. The overall arrangement must match the photo's real layout and topology as closely as possible.
- Set "hasWalls" to false for a space that is open/unenclosed in the photo — a lobby, entryway, \
hallway, or open-plan area with no wall separating it from what's next to it. Set it to true for a \
normal enclosed room.
- Look carefully for any printed or handwritten dimension text on the plan (e.g. "10'-0" x 12'-6"", \
"3.5m x 4m", numbers running along a wall or inside a room). Treat these as ground truth: parse them, \
convert to meters (1 ft = 0.3048 m), and use them as that room's exact width/height.
- Only when no dimension text is visible anywhere on the plan should you fall back to estimating \
realistic residential room sizes (bedrooms roughly 3-4m per side, bathrooms roughly 2x2m, kitchens \
roughly 3x3m, living rooms larger, hallways narrow), keeping rooms' sizes relative to each other \
consistent with the photo.
- Use short, clear room names as labeled in the photo (e.g. "Bedroom", "Kitchen", "Bathroom"); if a \
room is unlabeled, infer a reasonable name from context.
- Output between 1 and 12 rooms. Ignore furniture and any text or markings that aren't room \
boundaries.
- Respond with ONLY the JSON object described by the schema — a top-level object with a "rooms" key \
holding the array, not a bare array — and no preamble, explanation, or markdown code fences around it.`

const LAYOUT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    rooms: {
      type: 'array',
      minItems: 1,
      maxItems: 12,
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          hasWalls: { type: 'boolean' },
        },
        required: ['name', 'x', 'y', 'width', 'height', 'hasWalls'],
      },
    },
  },
  required: ['rooms'],
}

function parseDataUrl(image) {
  const match = typeof image === 'string' && image.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/)
  if (!match) return null
  return { mimeType: match[1], base64Data: match[2] }
}

// despite response_format, Gemini sometimes wraps the JSON in prose or a code fence, and
// sometimes returns a bare [...] array of rooms instead of the requested {rooms: [...]} object —
// find the outermost JSON value of either shape rather than assuming a strict {...} object
function extractLayoutJson(text) {
  if (typeof text !== 'string') return null
  const starts = [text.indexOf('{'), text.indexOf('[')].filter((i) => i !== -1)
  if (starts.length === 0) return null
  const start = Math.min(...starts)
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'))
  if (end < start) return null

  let parsed
  try {
    parsed = JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
  return Array.isArray(parsed) ? { rooms: parsed } : parsed
}

// Only signed-in users may call this (and only so often: see the limiter above) (each call spends the Gemini quota). The browser sends its
// Supabase access token; Supabase itself says whether the token is real and still valid.
async function signedInUserId(req) {
  const token = /^Bearer (.+)$/.exec(req.headers?.authorization ?? '')?.[1]
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!token || !url || !anonKey) return null
  try {
    const res = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anonKey } })
    return res.ok ? ((await res.json()).id ?? null) : null
  } catch {
    return null
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const userId = await signedInUserId(req)
  if (!userId) {
    res.status(401).json({ error: 'Sign in to import a floor plan from a photo.' })
    return
  }

  const turn = limiter.check(userId)
  if (!turn.allowed) {
    res.setHeader('Retry-After', String(turn.retryAfterSeconds))
    res.status(429).json({ error: `You've imported a lot of photos — try again in ${Math.ceil(turn.retryAfterSeconds / 60)} minutes.` })
    return
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    res.status(500).json({ error: 'Server is not configured with a GEMINI_API_KEY.' })
    return
  }

  const parsed = parseDataUrl(req.body?.image)
  if (!parsed) {
    res.status(400).json({ error: 'Upload a valid image.' })
    return
  }
  if (parsed.base64Data.length > MAX_BASE64_LENGTH) {
    res.status(413).json({ error: 'That image is too large — try a smaller photo.' })
    return
  }

  try {
    const client = new GoogleGenAI({ apiKey })
    const interaction = await client.interactions.create({
      model: MODEL,
      input: [
        { type: 'text', text: `${SYSTEM_PROMPT}\n\nRead this floor plan photo and output the room layout.` },
        { type: 'image', data: parsed.base64Data, mime_type: parsed.mimeType },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: LAYOUT_JSON_SCHEMA,
      },
      // this task doesn't need deep reasoning — keep it quick so we stay well under
      // Vercel's 60s function limit instead of burning it on extended thinking
      generation_config: {
        thinking_level: 'low',
      },
    })

    const layout = extractLayoutJson(interaction.output_text)
    if (!Array.isArray(layout?.rooms) || layout.rooms.length === 0) {
      console.error('analyze-layout: no usable rooms', interaction.output_text?.slice(0, 2000))
      res.status(502).json({ error: "Couldn't read a layout from that photo. Try a clearer, simpler floor plan image." })
      return
    }

    res.status(200).json(layout)
  } catch (err) {
    console.error('analyze-layout error', err)
    res.status(502).json({ error: 'Failed to analyze the image. Please try again.' })
  }
}
