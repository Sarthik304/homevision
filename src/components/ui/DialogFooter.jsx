// The button bar at the foot of the long dialogs (brief, cost estimate, shopping list, measuring checklist). It stays in reach
// however short the screen is: the content scrolls under it. `spaced` leaves a gap above it (see dialogButtonStyles for the buttons).
export function DialogFooter({ color, spaced = false, children }) {
  return (
    <div
      style={{
        position: 'sticky',
        bottom: -20,
        margin: spaced ? '12px -20px -20px' : '0 -20px -20px',
        padding: '10px 20px',
        background: color.bg,
        borderTop: `1px solid ${color.border}`,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
      }}
    >
      {children}
    </div>
  )
}

export function DialogButton({ look, ...props }) {
  return <button className="pixel-btn" style={look} {...props} />
}
