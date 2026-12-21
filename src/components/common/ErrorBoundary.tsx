import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** 'app' fills the screen; 'section' fits inside a page area. */
  variant?: 'app' | 'section';
  /** When this value changes (e.g. the active tab), a crashed section resets itself. */
  resetKey?: unknown;
}

interface State {
  error: Error | null;
}

/**
 * Catches render errors so one broken component shows a recoverable message
 * instead of a blank white screen.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ui] Render error caught by ErrorBoundary:', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  private reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;

    const isApp = this.props.variant === 'app';
    return (
      <div
        role="alert"
        className={
          isApp
            ? 'min-h-screen flex items-center justify-center p-6 bg-[#F3F7F4] dark:bg-[#0C1E19]'
            : 'flex items-center justify-center py-12 px-4'
        }
      >
        <div className="max-w-sm w-full text-center space-y-4 bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-6 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">Something went wrong</h2>
            <p className="text-sm text-[#64748B]">
              {isApp
                ? 'The app ran into a problem. Reloading usually fixes it.'
                : 'This section couldn’t be shown. Your data is safe.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {!isApp && (
              <button
                type="button"
                onClick={this.reset}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 border border-[#218C65] text-[#218C65] rounded-xl text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Try again
              </button>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 px-4 py-2.5 bg-[#218C65] hover:bg-[#163C32] text-white rounded-xl text-sm font-bold cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
