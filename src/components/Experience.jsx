import "../styles/Experience.css";
import ExperienceDeck from "./experience-desk/ExperienceDeck";

function Experience() {
  return (
    <section id="experience">
      <div className="section-wrapper">
        <p className="section-label">My Journey</p>

        <h2 className="section-title reveal">Experience &amp; Education</h2>

        <p className="xp-sub reveal reveal-delay-1">
          Where I&apos;ve built, learned &amp; competed.
        </p>

        <div className="reveal reveal-delay-2">
          <ExperienceDeck />
        </div>
      </div>
    </section>
  );
}

export default Experience;
