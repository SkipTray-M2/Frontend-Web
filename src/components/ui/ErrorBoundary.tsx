import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StatusIllustration } from '../graphics';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error boundary catch:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <StatusIllustration variant="error-boundary" />
            <h1 className="mt-4 text-lg font-semibold text-slate-900">
              Unexpected Application Error
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              An unexpected error interrupted this screen. Reload the application or return to
              Overview.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="secondary" onClick={() => window.location.assign('/')}>
                Return to Overview
              </Button>
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload Application
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
