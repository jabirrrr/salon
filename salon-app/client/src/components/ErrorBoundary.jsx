import { Component } from "react";

// Shows a plain message instead of a blank page if a screen crashes.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-full place-items-center p-4">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">Something went wrong on this screen</h1>
          <p className="mt-2 text-sm text-muted">Reload the page to load the latest data from the server.</p>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-panel p-3 text-left text-[11px] text-muted">{String(this.state.error)}</pre>
          <button onClick={() => window.location.assign("/")} className="mt-4 rounded-full bg-accent px-4 py-2 text-sm text-white">Reload</button>
        </div>
      </div>
    );
  }
}
