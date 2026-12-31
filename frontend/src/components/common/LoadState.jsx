import { Spinner } from "../ui/spinner";

// Shown in place of data that is loading or failed to load.
export function LoadState({ error }) {
  return error ? (
    <p role="alert" className="py-8 text-center text-sm text-destructive">
      {error}
    </p>
  ) : (
    <div className="flex justify-center py-8">
      <Spinner />
    </div>
  );
}
