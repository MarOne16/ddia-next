import { Mascot } from "@/components/game/Mascot";

/** Shown during navigation while a page streams in. Text-free, so it needs no translations on the server. */
export default function Loading() {
  return (
    <div className="grid min-h-[70vh] place-items-center" aria-busy="true">
      <Mascot mood="think" size={88} animate />
    </div>
  );
}
