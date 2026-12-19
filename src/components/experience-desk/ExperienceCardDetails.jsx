/* The part of a card that is revealed when it is pulled out of the deck. */
function ExperienceCardDetails({ item }) {
  return (
    <div className="xp-details">
      <p className="xp-place">@ {item.place}</p>

      {item.desc && <p className="xp-desc">{item.desc}</p>}

      {item.points && (
        <ul className="xp-points">
          {item.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {item.tags && (
        <div className="xp-tags">
          {item.tags.map((t) => (
            <span className="tl-chip" key={t}>
              {t}
            </span>
          ))}
        </div>
      )}

      <span className="xp-cta" aria-hidden="true">
        View Experience <i>→</i>
      </span>
    </div>
  );
}

export default ExperienceCardDetails;
