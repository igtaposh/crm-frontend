export default function ErrorMessage({ text }: { text: string }) {
  return text ? (
    <div role="alert" className="bg-danger/10 text-danger rounded-lg p-3">
      {text}
    </div>
  ) : null;
}
