import { FINISH_LABEL, RAIL_LABEL, RISERS_LABEL, STAIR_FINISHES, STAIR_RAILS, STAIR_RISERS, stairFinish, stairRail, stairRisers } from '../../utils/stairStyle'

// How one stair looks, in three choices: what it is made of, what runs along its open sides, and whether the steps are solid blocks or open
// slabs you can see through. They show in the 3D view (the plan draws every stair the same). `onChange` gets what changed, as { finish },
// { rail } or { risers }.
export default function StairStyleFields({ stair, onChange, fieldLabel, inputStyle }) {
  const fields = [
    { key: 'finish', title: 'Material', label: 'Stair material', value: stairFinish(stair), values: STAIR_FINISHES, words: FINISH_LABEL },
    { key: 'rail', title: 'Railing', label: 'Stair railing', value: stairRail(stair), values: STAIR_RAILS, words: RAIL_LABEL },
    { key: 'risers', title: 'Steps', label: 'Stair steps', value: stairRisers(stair), values: STAIR_RISERS, words: RISERS_LABEL },
  ]
  return (
    <>
      {fields.map(({ key, title, label, value, values, words }) => (
        <div key={key}>
          <label style={fieldLabel}>{title}</label>
          <select aria-label={label} value={value} onChange={(e) => onChange({ [key]: e.target.value })} style={inputStyle}>
            {values.map((option) => (
              <option key={option} value={option}>
                {words[option]}
              </option>
            ))}
          </select>
        </div>
      ))}
    </>
  )
}
