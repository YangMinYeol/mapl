import { Component } from "react";
import { LoadError } from "./LoadFeedback";

export default class RetryBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { children, message, onRetry } = this.props;
    if (!this.state.failed) return children;
    return (
      <LoadError
        message={message}
        onRetry={onRetry ?? (() => window.location.reload())}
      />
    );
  }
}
