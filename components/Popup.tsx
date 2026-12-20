import { useEffect, useRef } from "react";
import { X } from "lucide-react";
export default function Popup({
  title,
  children,
  close,
  drawer = false,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`max-w-full border-2 border-strong bg-panel p-5 text-ink shadow-xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-xs sm:p-6 ${drawer ? "record-drawer scroll-py-24 my-0 mr-0 ml-auto h-dvh max-h-dvh w-full sm:w-160 motion-safe:animate-slide-in" : "m-auto max-h-[92dvh] w-[94vw] sm:w-122.5 motion-safe:animate-appear"}`}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onPointerDown={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div
        className={`flex flex-wrap items-center gap-3 justify-between mb-5 ${drawer ? "sticky -top-5 sm:-top-6 z-20 -mx-5 -mt-5 px-5 sm:-mx-6 sm:-mt-6 sm:px-6 py-4 border-b border-line bg-panel" : ""}`}
      >
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <button
          type="button"
          className="btn btn-icon"
          onClick={close}
          aria-label="Close"
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
