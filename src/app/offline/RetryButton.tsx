"use client";
export function RetryButton() {
  return (
    <div className="mt-5 flex justify-center gap-2">
      <button className="btn btn-primary" onClick={() => location.reload()}>Try again</button>
      <button className="btn" onClick={() => history.back()}>Go back</button>
    </div>
  );
}
