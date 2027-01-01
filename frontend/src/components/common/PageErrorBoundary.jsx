import { Component } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";

// Keeps the menu and header when a page can't be shown, usually because its
// code could not be downloaded. The reason goes in a toast. Opening another page (`path`) clears it.
export class PageErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    toast.error("We couldn't open this page", {
      id: "page-error",
      description: "Check your internet connection, then reload.",
    });
  }

  componentDidUpdate(previous) {
    if (this.state.failed && previous.path !== this.props.path) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;

    // React remembers a failed download, so only a reload tries it again.
    return (
      <EmptyState icon={WifiOff} title="Page not loaded">
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </EmptyState>
    );
  }
}
