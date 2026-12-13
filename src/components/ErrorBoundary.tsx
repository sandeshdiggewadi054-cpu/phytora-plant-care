import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { PhytoraLogo } from './BrandLogo';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let display = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        display = `Database ${parsed.operationType || 'operation'} failed (${parsed.path || 'unknown path'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: display };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen text-[#e0e7e1] flex items-center justify-center p-6">
          <div className="w-full max-w-md fg-glass-modal p-7 space-y-4">
            <div className="flex items-center gap-3">
              <PhytoraLogo className="w-9 h-9 shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-[#e0e7e1]">PHYTORA</p>
                <p className="text-xs text-[#e0e7e1]/60">Smart Plant Care Assistant</p>
              </div>
            </div>
            <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#fca5a5] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#fca5a5]">
                  Something went wrong
                </p>
                <p className="text-xs text-[#fca5a5]/90 leading-relaxed break-words">
                  {this.state.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 fg-btn-primary px-4 py-2.5 text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload PHYTORA</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
