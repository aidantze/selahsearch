import { Component, type ReactNode } from 'react';

/** Shows a way forward instead of a blank page if the app itself crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-dvh items-center justify-center bg-selah-gradient p-6 text-center">
        <div role="alert" className="max-w-md">
          <h1 className="font-serif text-3xl">Something went wrong</h1>
          <p className="mt-3 text-selah-muted">
            SelahSearch ran into a problem. Reload the page to start again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary mt-6"
          >
            Reload page
          </button>
        </div>
      </main>
    );
  }
}
