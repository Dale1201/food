export function LabelWarnings({ warnings }: { warnings: string[] }) {
  return (
    <div role="status" className="text-sm empty:hidden" data-testid="label-warnings">
      {warnings.length > 0 && (
        <div className="rounded-md border border-warn/40 bg-warn/10 px-4 py-2.5">
          <p className="font-medium">Worth checking against the packet</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
