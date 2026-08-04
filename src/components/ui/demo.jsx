import { Footerdemo } from "@/components/ui/footer-section";

function Footer({ onNavigate }) {
  return (
    <div className="block">
      <Footerdemo onNavigate={onNavigate} />
    </div>
  );
}

export { Footer };
