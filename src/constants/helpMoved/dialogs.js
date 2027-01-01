// Help topics moved out of the top bar, the dialogs (start over, open, save, estimates, brief, import…) and the account and sharing panels.
// Each is { id, group, title, answer, words? }: see the top of ../helpTopics.js.
export const DIALOG_TOPICS = [
  // ---- Getting started
  {
    id: 'dialog-welcome',
    group: 'Getting started',
    title: 'What can I do in HomeVision, and where do I begin?',
    answer:
      'Lay out your rooms in 2D, then switch to 3D to walk around them. In 3D, double-click a wall to put in doors, windows or pictures, and double-click the floor to bring in furniture. In 2D, click a room to select it and drag it to reposition. The first screen offers a ready-made home, a blank plot or the sample home; uploading a floor plan from a photo or a PDF is coming soon.',
    words: ['welcome', 'first', 'begin', 'beginning', 'overview', 'what is', 'about', 'intro', 'introduction', 'tour', 'sample home', 'upload floor plan', 'click', 'select'],
  },
  {
    id: 'dialog-ready-made',
    group: 'Getting started',
    title: 'What are the ready-made homes and the blank plan?',
    answer:
      'The ready-made homes are furnished starting points, one for each size of home: a furnished 1, 2, 3 or 4 BHK on a plot of a usual size. Pick one to replace the plan you have open now, then change anything in it. A blank plan is an empty plot, 30 × 40 ft (9 × 12 m when the plan is in metres) to start with, and you can change it: you put in your own rooms one by one. The sample home is a three-bedroom home to look around and change as you like.',
    words: ['template', 'bhk', 'sample', 'blank', 'empty', 'plot size', 'starting point', 'furnished', 'homes', 'one bedroom', 'two bedroom', 'three bedroom', 'four bedroom'],
  },
  {
    id: 'dialog-start-over-keep',
    group: 'Getting started',
    title: 'What do I lose when I begin a new plan, and how do I keep the old one first?',
    answer:
      'The Start over box says what goes: the plan on screen and the undo history. A plan kept only in this browser is gone for good, and a free account keeps it safe. A plan saved in your account can be opened again from My designs; changes since your last save, or a plan never saved to the account, are lost. Designs saved to your account are never touched. Before you go on, press Save it to my account first, or Copy a link to this plan first: to bring the plan back, paste that link into Open design. A plan too big for a link has to be saved to your account instead.',
    words: ['lose', 'lost', 'keep', 'backup', 'before', 'replace', 'undo', 'clear', 'fresh', 'new plan', 'copy link', 'safe'],
    actions: ['start-over'],
  },

  // ---- Saving and sharing
  {
    id: 'dialog-kept-here',
    group: 'Saving and sharing',
    title: 'Where is my plan kept when I am not signed in, and what does Save do?',
    answer:
      'Signed out, your plan is kept in this browser, on this device only, as you work. Clearing the browser\'s data, or using a private window, would lose it. If the browser refuses to store it, the bar says Not saved on this device, and closing the page would lose the plan. A free account keeps it online and lets you share it. Signed in, Save puts it in your account and says where things stand: Saving…, Saved with the time, Unsaved changes or Couldn\'t save. Until you press Save, the account has only the last saved version; this device keeps your latest changes too.',
    words: ['browser', 'device', 'private window', 'incognito', 'clear data', 'cookies', 'storage', 'account', 'unsaved', 'saved', 'saving', 'autosave', 'lose', 'lost', 'free account', 'sign up', 'keeps'],
    actions: ['sign-in'],
  },
  {
    id: 'dialog-offline',
    group: 'Saving and sharing',
    title: 'What waits when I am offline?',
    answer:
      'Your plan is kept on this device while you work, so nothing is lost. Saving to your account, and sending a link by message, wait until you are back online. If you are looking at someone else\'s plan, you can still look around it, and saving a copy to your account waits until you are back online.',
    words: ['no internet', 'no connection', 'wifi', 'disconnected', 'network', 'back online', 'waits', 'offline'],
  },
  {
    id: 'dialog-install-app',
    group: 'Saving and sharing',
    title: 'What does Install the app do, and how do I add it to an iPhone?',
    answer:
      'Install the app opens HomeVision like an app, with its own icon, and it works with no connection too. An iPhone or iPad has no such button: tap the Share button in Safari (the square with an arrow, at the bottom or top of the screen), then choose Add to Home Screen.',
    words: ['install', 'icon', 'pwa', 'safari', 'square with an arrow', 'standalone'],
  },
  {
    id: 'dialog-share-link',
    group: 'Saving and sharing',
    title: 'What does a share link hold, and can I switch it off?',
    answer:
      'Anyone with the link can look around your plan in 2D and 3D, with no sign-up needed, and they cannot change yours. The link holds the plan as it is now: changes you make later are not in it, so make a new link to send them. A link made this way cannot be switched off once it is out, so send it only to people you trust. If your brief is written, a box lets you put it in the link, and anyone with the link can read it. When a plan is too long for a link, the pictures and wallpapers on the walls are left out first, then the brief (it is still in the file and in the plan pack); if it is still too big, download the plan as a file and send that.',
    words: ['link', 'url', 'privacy', 'trust', 'later changes', 'stale', 'too long', 'too big', 'pictures left out', 'brief in link', 'no account', 'anyone'],
    actions: ['share'],
  },
  {
    id: 'dialog-share-saved',
    group: 'Saving and sharing',
    title: 'How do I share a saved design with a link I can switch off?',
    answer:
      'Save the plan, then use Share on its card in My designs and press Turn on sharing and get the link. Anyone with the link can look around the design and save a copy of their own; they cannot change yours. Link works for sets how long it stays on, and an expired link shows nothing until you choose a new time. The box counts how often it is opened: opens are only counted, not named. Show a QR code to scan gives a picture a phone camera can open from a screen or a printout, and Download QR code saves it. Stop sharing turns the link off whenever you like. Expiry and open counts need the latest database setup.',
    words: ['expire', 'expiry', 'stop sharing', 'turn off', 'qr', 'qr code', 'scan', 'opens', 'count', 'public', 'link works for', 'my designs', 'switch off'],
  },
  {
    id: 'dialog-share-part',
    group: 'Saving and sharing',
    title: 'What is in a link or file for just one room or floor?',
    answer:
      'Only that part: the other rooms, your plot and your brief are left out, so it suits a quick opinion without sending the whole house. Doors and windows into rooms that are left out stay as plain openings in the wall. To pick the part, click a room on the plan (Shift-click for several) and open Share again; with more than one floor you can also share just the floor you are looking at. The file you download for a part holds only that part too.',
    words: ['single room', 'one room', 'part', 'partial', 'floor only', 'opinion', 'nothing is picked', 'pick a room', 'selected rooms'],
    actions: ['share'],
  },
  {
    id: 'dialog-file-types',
    group: 'Saving and sharing',
    title: 'What are the plan file, the drawing (SVG) and the CAD file (DXF)?',
    answer:
      'The plan file keeps the whole plan: a backup, or something to send. Open it again from Open design; it lists every size in metres and holds your brief if you wrote one. The drawing (SVG) is for a document or a design tool: it stays sharp at any size, is drawn to scale (1:100 where it fits), has the floor you are looking at, and needs the 2D plan. The CAD file (DXF) is for CAD programs, to keep working on: walls, doors, windows, furniture and room names, each on its own layer, at true size in millimetres, for the floor you pick.',
    words: ['backup', 'svg', 'dxf', 'cad', 'millimetres', 'scale', '1:100', 'layers', 'vector', 'file', 'download', 'drawing'],
    actions: ['share'],
  },
  {
    id: 'dialog-list-pack',
    group: 'Saving and sharing',
    title: 'What are the shopping list and the plan pack for my architect?',
    answer:
      'The shopping list is what the plan needs, counted: the floor, walls, paint, doors, windows and every piece of furniture, as a spreadsheet with a Price column to fill in. The plan pack, for an architect, is pages with your brief, a plan of each floor, a 3D picture, the rooms and areas, the doors and windows, and a checklist for measuring on site. Print the pages, or save them as a PDF.',
    words: ['spreadsheet', 'price column', 'plan pack', 'architect', 'pdf', 'pages', 'checklist', 'measuring', 'download', 'quantities', 'bill'],
    actions: ['share'],
  },
  {
    id: 'dialog-open-link',
    group: 'Saving and sharing',
    title: 'What does a link that opens look like, and what if it will not open?',
    answer:
      'The share link of a saved design looks like https://…/?design=… and a link from Share at the top is a long one with #plan=… in it. Copy the whole link and paste it into Open design. A plan file you saved opens with Open a plan file, and it replaces the plan you have open. A design may be unavailable because its link expired, was turned off, or the design was deleted.',
    words: ['paste', 'invalid', 'not a link', 'error', 'unavailable', 'expired', 'deleted', 'plan file', 'open design', '?design=', '#plan='],
    actions: ['open-design'],
  },
  {
    id: 'dialog-shared-plan',
    group: 'Saving and sharing',
    title: 'What happens when I open a plan someone shared with me?',
    answer:
      'A bar at the top says you are viewing it, shared with you. Changes you make here will not affect the original. Press Save a copy to keep your own in your account (it asks you to sign in first); after that it is yours to edit freely. The cross dismisses the bar.',
    words: ['viewing', 'shared with you', 'banner', 'save a copy', 'copy', 'original', 'sign in to save', 'dismiss'],
  },
  {
    id: 'dialog-my-designs',
    group: 'Saving and sharing',
    title: 'How do I open, rename, copy or delete my saved designs?',
    answer:
      'Each saved design in My designs shows its picture, area and when you last changed it, with Open, Rename, Copy…, Share… and Delete. Opening a design replaces the plan on screen, and it asks first when that plan is not saved. Delete cannot be undone: if it is the plan you have open, it stays on screen but is no longer in your list. Delete all also frees up your storage. Account… holds downloading all your designs, changing your password and deleting your account.',
    words: ['rename', 'open', 'delete', 'delete all', 'storage', 'saved designs', 'card', 'picture', 'search', 'sort', 'update', 'new design', 'list'],
  },
  {
    id: 'dialog-save-copy',
    group: 'Saving and sharing',
    title: 'What is the difference between Save as a copy and Copy…?',
    answer:
      'Save as a copy saves the plan as it is now, changes not yet saved included, as a new design to try something out. You then edit the copy, and the original is as you last saved it. Copy… on a saved design\'s card copies what was last saved, so changes you have not saved are not in it; the copy is listed with your saved designs.',
    words: ['duplicate', 'copy', 'try something out', 'experiment', 'new design', 'unsaved changes', 'original', 'my designs'],
  },
  {
    id: 'dialog-brief',
    group: 'Saving and sharing',
    title: 'What is the brief for my architect, and who can see it?',
    answer:
      'Say what you want from the home, in your own words, and answer only what you like: your architect reads it with the plan. It is saved as you type. Signed in it is saved with the design when you press Save; signed out it is kept with your plan in this browser, and a free account keeps it online. It also goes into a plan file, a share link (you can leave it out) and the plan pack, so write only what you would tell the people you send those to.',
    words: ['architect', 'brief', 'privacy', 'private', 'who will live here', 'letters', 'limit', '2000', 'wishes', 'requirements', 'write', 'answer'],
  },
  {
    id: 'dialog-brief-boxes',
    group: 'Saving and sharing',
    title: 'What do I write in each box of the brief?',
    answer:
      'Must-haves: what the home cannot do without, such as a pooja room, parking for two cars or a store room. Nice to have: good if there is space and money for them. Things you do not want: anything you have seen and disliked, or that has not worked for you before. Budget, roughly: any words you like, such as "40 to 50 lakh" or "about $200,000". Style and look you like: bright and open, traditional, modern, wooden floors… Vastu, access and other needs: directions to follow, step-free access for an older person, anything the plan has to respect. About the plot or site: which side the road is on, neighbours, slope, trees, anything you know about the ground. Questions for your architect: things you want answered before building starts. Anything else: anything else your architect should know.',
    words: ['brief', 'must have', 'nice to have', 'dislikes', 'budget', 'style', 'vastu', 'site', 'questions', 'pooja', 'parking', 'lakh', 'example', 'hint'],
  },

  // ---- Estimates and checks
  {
    id: 'dialog-cost-rates',
    group: 'Estimates and checks',
    title: 'How does the cost estimate work, and what do I type in?',
    answer:
      'HomeVision has no prices of its own: you type your own rates (from a quote or your contractor), and each is multiplied by what is counted in your plan, room by room. For each kind of thing type a low and a high rate; if you only have one, type it in either box. Area rates are per square foot, per m² or per yd² to match your plan (a plan in inches shows rates per square foot, as nobody prices a floor per square inch); the rest are per piece. A wall\'s rate is for one face (length times height). Only what is in your plan is listed, and the rates you type are kept for next time. All other furniture is the rate used for any piece that has no rate of its own.',
    words: ['cost', 'price', 'estimate', 'rate', 'rates', 'contractor', 'quote', 'low', 'high', 'per sq ft', 'per piece', 'indicative', 'rough', 'budget'],
  },
  {
    id: 'dialog-cost-currency',
    group: 'Estimates and checks',
    title: 'What does the currency symbol do, and what is the rate set name?',
    answer:
      'The currency symbol is only written beside the numbers: nothing is converted. ₹ groups digits the Indian way (12,34,567). The rate set name, such as the city or your contractor, is printed on the page.',
    words: ['currency', 'symbol', 'rupee', 'dollar', 'euro', 'pound', 'convert', 'rate set', 'name', 'indian', 'lakh', 'digits'],
  },
  {
    id: 'dialog-cost-rooms',
    group: 'Estimates and checks',
    title: 'How is the estimate split between rooms, and what is in the figure?',
    answer:
      'A wall between two rooms is split half and half between them. An outside wall goes with the room inside it, and a wall drawn inside a room is that room\'s own. Paint on the outside goes with the room that built that wall. Each line is worked out from the exact amount and rounded to a whole number, so the figures add up. The figure covers only what has a rate: kinds of thing counted in your plan with no rate are listed as not in the figure, and the printed page lists what the figure covers, what is counted but has no rate, and what it does not cover.',
    words: ['by room', 'cost by room', 'wall split', 'half and half', 'outside wall', 'paint', 'rounded', 'home total', 'no rate', 'covers', 'inclusions', 'exclusions', 'print'],
  },
  {
    id: 'dialog-cost-leaves-out',
    group: 'Estimates and checks',
    title: 'What does the cost estimate leave out?',
    answer:
      'It is indicative only, a rough guide for planning a budget, not a price from a builder or a supplier. It does not cover: land, and what it costs to buy it; approvals, permissions, and government or municipal fees; fees of an architect, designer or engineer; foundations, the structure and the roof, and anything else the plan does not draw; plaster, ceilings, skirting, and door and window frames; electrical and plumbing work, and fixtures and fittings beyond the pieces counted; labour, unless the rates you typed already include it; tax (such as GST), delivery and transport; waste, cutting and breakage, as nothing extra is put on top of what the drawing needs, so ask your supplier how much extra to allow; and price changes between now and when you buy. Your own note is printed with the inclusions and exclusions.',
    words: ['exclusions', 'not covered', 'not included', 'disclaimer', 'quote', 'labour', 'gst', 'tax', 'land', 'fees', 'waste', 'note', 'plaster', 'electrical', 'plumbing'],
  },
  {
    id: 'dialog-cost-kept',
    group: 'Estimates and checks',
    title: 'Where are my cost rates kept, and who can see them?',
    answer:
      'Your rates, symbol and notes are kept in this browser only, signed in or not. They are not part of your plan, your plan link or your saved designs, so nobody you share the plan with sees them. If the browser would not keep them, they work until you close the page.',
    words: ['privacy', 'private', 'browser', 'saved', 'share', 'kept', 'clear rates', 'remember', 'next time'],
  },
  {
    id: 'dialog-quantities-caveats',
    group: 'Estimates and checks',
    title: 'Can I rely on the shopping list and quantities?',
    answer:
      'They are counted from your plan, so check every figure on site before you order anything or ask anyone for a price. There are no prices here: they differ from town to town and shop to shop, so the Price column is left empty for you to fill in; print the list or save it as a PDF, or download it as a spreadsheet. The figures are exactly what the drawing needs, with nothing extra for waste, cutting or breakage: order a little extra, as 5 to 10 per cent is usual for tiles, planks and paint, and your supplier can say how much. Not counted: foundations and the roof, plumbing and wiring, plaster, ceilings, skirting, door and window frames, and anything the plan does not show. Lengths, areas and volumes are in the unit of your plan. It works the same signed in or out, and it is counted again from the plan each time.',
    words: ['bill', 'quantities', 'shopping list', 'materials', 'waste', 'extra', 'order', 'price', 'spreadsheet', 'pdf', 'units', 'not counted', 'supplier', 'tiles', 'planks'],
  },
  {
    id: 'dialog-quantities-parts',
    group: 'Estimates and checks',
    title: 'What do the floors, walls and paint in the shopping list count?',
    answer:
      'Floors: the floor to cover in each room, inside the walls (every floor of the house), which equals the carpet area on the Area card. Walls: the brick or block walls the plan draws, outside and between rooms, and the walls drawn inside rooms, 3 m high (a wall you set lower is counted at its own height); each wall between two rooms is counted once, and doors and windows are not taken out. Paint: the wall you can see, with the doors and windows taken out, for each colour the rooms are set to. Ceilings are not included, and a wall face with a wallpaper in 3D is not counted as paint (the plan does not know how much wallpaper to buy: ask your supplier).',
    words: ['floors', 'walls', 'paint', 'carpet area', 'wallpaper', 'wall height', 'counted', 'ceilings', 'brick', 'block', 'shopping list', 'quantities'],
  },
  {
    id: 'dialog-quantities-openings',
    group: 'Estimates and checks',
    title: 'What do doors, windows, stairs, columns, beams and furniture count?',
    answer:
      'Doors: how many of each; every door is 2.1 m high, because the plan has no door height of its own. Windows: how many of each, with how high the bottom of each is above the floor. Stairs: each staircase that climbs to the floor above. Columns and beams: each one marked on the plan, beams counted by their size (width × deep) with the length of each size totalled; what they are made of and what they carry is for your architect or structural engineer to say. Furniture and fittings: every piece you have placed, by kind and size (width × depth × height), with the rooms it is in.',
    words: ['doors', 'windows', 'stairs', 'columns', 'beams', 'furniture', 'fittings', 'door height', 'sill', 'engineer', 'structural', 'shopping list', 'quantities'],
  },

  // ---- The 3D view
  {
    id: 'dialog-light-tones',
    group: 'The 3D view',
    title: 'What do Neutral, Warm and Cold light mean?',
    answer:
      'They change the colour of the light in 3D. Neutral is daylight, about 5500 K. Warm is cosy, about 3000 K. Cold is crisp, about 7500 K. Dark mode is in the same Lighting menu.',
    words: ['lighting', 'kelvin', 'tone', 'colour of light', 'color of light', 'daylight', 'cosy', 'crisp', 'temperature'],
  },

  // ---- Account and privacy
  {
    id: 'dialog-account',
    group: 'Account and privacy',
    title: 'How do I download all my designs, change my password or delete my account?',
    answer:
      'Open Account in the top bar, or Account… in My designs. Download all my designs gives one file with every design saved to your account: each one\'s name, rooms, doors, windows, furniture, stairs and wall pictures, its units, which way north points, how high the walls are cut in 3D, and when you last edited it. It also has your email. A plan you have open but have not saved is not in it, so save it first. Change my password asks for the new one twice. Deleting your account also deletes every design saved to it, so download them first if you want a copy; you type DELETE to confirm, and it cannot be undone.',
    words: ['account', 'download all', 'export', 'password', 'change password', 'delete account', 'remove account', 'privacy', 'data', 'email', 'backup', 'gdpr'],
  },
  {
    id: 'dialog-forgot-password',
    group: 'Account and privacy',
    title: 'I forgot my password, or the link in my email does not work',
    answer:
      'On the sign-in box press Forgot password? and type the email address you signed up with: we will send a link to choose a new password. The answer is the same whether or not the address has an account. The email can take a minute or two to arrive, so look in your spam folder too. Each link works only once, and only for a short while; if it has expired or been used, ask for another. After choosing a new password you are signed in either way, and you can change your password later in Account. A password needs at least 6 characters.',
    words: ['reset', 'forgot', 'lost password', 'email', 'spam', 'expired link', 'used link', 'new password', 'sign in', 'login', 'link expired', 'characters'],
    actions: ['sign-in'],
  },
  {
    id: 'dialog-sign-in-plan',
    group: 'Account and privacy',
    title: 'What happens to my plan when I sign in or create an account?',
    answer:
      'Your plan stays on screen, just as you left it, and nothing is replaced. If you came in through Save or Share, it is saved to your account at once. Otherwise you are asked whether to keep working on it and save it to your account, or to open a saved design instead (which replaces the plan on screen, and you are asked again first); Not now keeps it in this browser, and Save at the top works any time. A new account may ask you to confirm your email first: your plan stays safe in this browser meanwhile, and when you are back you can save it to your account.',
    words: ['sign in', 'sign up', 'create account', 'confirm email', 'login', 'keep working', 'not now', 'replace', 'saved design', 'confirmation'],
    actions: ['sign-in'],
  },
]
