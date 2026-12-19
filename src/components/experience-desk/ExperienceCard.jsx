import ExperienceCardDetails from "./ExperienceCardDetails";
import { pad } from "./experienceData";

/*
  One card of the deck. The same markup serves both modes:
    hover  – desktop: slot is absolutely positioned & spring-driven
    swipe  – touch:   slots share one grid cell and are flicked through

  slot  = layout box (position / z-index)
  card  = the visible card (3D transform, shadow, dim overlay)
*/
function ExperienceCard({
  item,
  index,
  mode,
  active = false,
  register,
  slotProps,
  cardProps,
  toggleProps,
}) {
  const num = pad(index + 1);

  return (
    <div
      className="xp-slot"
      ref={(el) => register("slot", index, el)}
      {...slotProps}
    >
      <article
        className="xp-card"
        data-active={active}
        data-mode={mode}
        data-xp={item.id}
        ref={(el) => register("card", index, el)}
        {...cardProps}
      >
        <div className="xp-face" ref={(el) => register("face", index, el)}>
          <header className="xp-strip">
            <span className="xp-num">{num}</span>
            <div className="xp-heading">
              <h3 className="xp-org">{item.org}</h3>
              <p className="xp-role">{item.role}</p>
            </div>
            <span className="xp-period">{item.period}</span>
          </header>

          <ExperienceCardDetails item={item} />
        </div>

        <span className="xp-frame" aria-hidden="true" />

        <span className="xp-vert" aria-hidden="true">
          {item.org}
        </span>

        <span className="xp-shine" aria-hidden="true" />

        <span className="xp-big" aria-hidden="true">
          {num}
        </span>

        {toggleProps && (
          <button
            type="button"
            className="xp-toggle"
            aria-haspopup="dialog"
            aria-label={`View experience: ${item.role}, ${item.org}, ${item.period}`}
            {...toggleProps}
          />
        )}
      </article>
    </div>
  );
}

export default ExperienceCard;
