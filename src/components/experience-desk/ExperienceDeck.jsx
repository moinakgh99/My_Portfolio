import { useCallback, useState } from "react";
import { EXPERIENCE } from "./experienceData";
import { useMedia } from "./useMedia";
import HoverDeck from "./HoverDeck";
import SwipeDeck from "./SwipeDeck";
import ExperienceModal from "./ExperienceModal";
import "../../styles/ExperienceDeck.css";

/*
  Desktop (real hover + fine pointer + room to spread out): a hand of cards
  fanned out; hovering pulls one out, clicking opens its full details.
  Everything else — phones, tablets, touch laptops used by touch — gets a
  swipeable deck (tap the top card to open it).
*/
const HOVER_QUERY = "(hover: hover) and (pointer: fine) and (min-width: 960px)";
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

/* `mode` ("fan" | "swipe") forces a layout — handy for previews and testing. */
function ExperienceDeck({ items = EXPERIENCE, mode }) {
  const hoverCapable = useMedia(HOVER_QUERY);
  const canHover = mode ? mode === "fan" : hoverCapable;
  const reduce = useMedia(REDUCE_QUERY);
  const [open, setOpen] = useState(null); // index of the open card, or null
  const close = useCallback(() => setOpen(null), []);

  return (
    <>
      {canHover ? (
        <HoverDeck items={items} reduce={reduce} openIndex={open} onOpen={setOpen} />
      ) : (
        <SwipeDeck items={items} reduce={reduce} syncTo={open} onOpen={setOpen} />
      )}

      {open !== null && (
        <ExperienceModal
          items={items}
          index={open}
          reduce={reduce}
          onClose={close}
          onNavigate={setOpen}
        />
      )}
    </>
  );
}

export default ExperienceDeck;
