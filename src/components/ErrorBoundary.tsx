import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('FinTrack ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let displayMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          displayMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
        }
      } catch {
        // Not JSON, use raw error message
      }

      return (
        <div className="min-h-screen bg-[#071112] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0E1A1C] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Unable to complete request
              </h2>
              <p className="text-sm text-slate-400 mt-1 break-words">
                {displayMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full min-h-[44px] rounded-xl bg-[#22D392] text-[#051B14] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#1EC085] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload FinTrack
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
