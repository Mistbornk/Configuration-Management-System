import { Component } from 'react';

export class PageLoadBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div role="alert" className="p-6 border rounded bg-white">
      <p>This page could not load. Reload to fetch the latest application files.</p>
      <button onClick={() => window.location.reload()} className="mt-3 border rounded px-3 py-2">Reload application</button>
    </div>;
    return this.props.children;
  }
}
