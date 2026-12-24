export default function Loading() {
  return (
    <div role="status" className="grid gap-7">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-64 max-w-full bg-field-deep" />
      <div className="sheet h-64" />
    </div>
  );
}
