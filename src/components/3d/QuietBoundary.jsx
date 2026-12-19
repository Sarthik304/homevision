import { Component } from 'react'

// Shows its children, or nothing at all if they throw (a failed download, say) — without taking the rest
// of the page down with them.
export default class QuietBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
