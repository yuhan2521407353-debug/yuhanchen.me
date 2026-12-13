import Image from "next/image";
import { experience, projects, technicalSkills } from "./data/portfolio";
import { profile } from "./data/profile";
import styles from "./portfolio.module.css";

const sections = [
  ["Experience", "#experience"],
  ["Projects", "#projects"],
  ["Skills", "#skills"],
  ["Contact", "#contact"],
] as const;

export default function Home() {
  return (
    <>
      <a className={styles.skipLink} href="#main">Skip to content</a>
      <header id="top" className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <a className={styles.brand} href="#top" aria-label="Yuhan Chen, back to top">{profile.name}</a>
          <nav className={styles.nav} aria-label="Main navigation">
            {sections.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>
        </div>
      </header>

      <main id="main" className={styles.container} tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="name">
          <div className={styles.intro}>
            <p className={styles.focus}>Software Engineering &amp; Applied AI</p>
            <h1 id="name">{profile.name}</h1>
            <p className={styles.summary}>
              I’m a computer science student with hands-on experience in medical office operations. I build software to simplify routine work.
            </p>
            <div className={styles.actions}>
              <a className={styles.button} href="#experience">View experience <span aria-hidden="true">↓</span></a>
              <a className={styles.textLink} href="#contact">Get in touch <span aria-hidden="true">↗</span></a>
            </div>
          </div>

          <aside id="education" className={styles.education} aria-labelledby="education-title">
            <h2 id="education-title">Education</h2>
            <p className={styles.university}>{profile.university}</p>
            <p className={styles.degree}>{profile.program}</p>
            <dl>
              <div><dt>Dates</dt><dd>{profile.educationDates}</dd></div>
              <div><dt>Based in</dt><dd>{profile.location}</dd></div>
            </dl>
          </aside>
        </section>

        <section id="experience" className={styles.section} aria-labelledby="experience-title">
          <h2 id="experience-title">Experience</h2>
          <div className={styles.experience}>
            {experience.map((entry) => (
              <article key={entry.role} className={styles.experienceRow}>
                <p className={styles.date}>{entry.dates}</p>
                <div>
                  <h3>{entry.role}</h3>
                  <p className={styles.organization}>{entry.organization} <span>· {entry.location}</span></p>
                  <p className={styles.roleDetail}>{entry.description}</p>
                  {"details" in entry ? (
                    <ul className={styles.details}>
                      {entry.details.map((detail) => <li key={detail}>{detail}</li>)}
                    </ul>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="projects" className={styles.section} aria-labelledby="projects-title">
          <h2 id="projects-title">Selected Projects</h2>
          <div className={styles.projectGrid}>
            {projects.map((project) => (
              <article key={project.title} className={styles.project}>
                <div className={styles.projectHeading}>
                  <h3>{project.title}</h3>
                  <p className={styles.date}>{project.dates}</p>
                </div>
                <p className={styles.projectLead}>{project.description}</p>
                <ul className={styles.details}>
                  {project.details.map((detail) => <li key={detail}>{detail}</li>)}
                </ul>
                <ul className={styles.stack} aria-label={`${project.title} technologies`}>
                  {project.stack.map((item) => <li key={item}>{item}</li>)}
                </ul>
                <a className={styles.textLink} href={project.source}>View source on GitHub <span aria-hidden="true">↗</span></a>
              </article>
            ))}
            <article className={styles.project}>
              <div className={styles.projectHeading}>
                <h3>Dusk Alley <span lang="zh-CN">· 暮巷</span></h3>
                <p className={styles.date}>Dec 2026</p>
              </div>
              <a href="/muxiang.html" className={styles.gamePreview} aria-label="Explore Dusk Alley">
                <Image src="/muxiang.jpg" width={800} height={320} unoptimized alt="Lanterns and passersby on a stone street at sunset" />
              </a>
              <p className={styles.projectLead}>
                Wander a canal town from dawn to lantern light. Share the lanes with dogs and cats, sample tea and pastries, and rest in your own courtyard home.
              </p>
              <a className={styles.textLink} href="/muxiang.html">Play in browser <span lang="zh-CN">· 入巷漫游</span> <span aria-hidden="true">→</span></a>
            </article>
          </div>
        </section>

        <section id="skills" className={styles.section} aria-labelledby="skills-title">
          <h2 id="skills-title">Technical Skills</h2>
          <dl className={styles.skillGrid}>
            {technicalSkills.map((group) => (
              <div key={group.name}>
                <dt>{group.name}</dt>
                <dd>{group.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="contact" className={`${styles.section} ${styles.contact}`} aria-labelledby="contact-title">
          <div>
            <h2 id="contact-title">Contact</h2>
            <p>Open to software engineering and applied AI internships.</p>
          </div>
          <div className={styles.contactLinks}>
            <a className={styles.button} href={`mailto:${profile.email}`}>Email me <span aria-hidden="true">↗</span></a>
            <a className={styles.textLink} href={profile.linkedin}>LinkedIn <span aria-hidden="true">↗</span></a>
            <a className={styles.textLink} href={profile.github}>GitHub <span aria-hidden="true">↗</span></a>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.container} ${styles.footerInner}`}>
          <p>{profile.name}</p>
          <section className={styles.staff} aria-labelledby="frontdesk-access-title">
            <h2 id="frontdesk-access-title">Clinic staff access</h2>
            <a href="https://frontdesk.yuhanchen.me/staff/login" rel="noreferrer">Staff login / 前台平台登录</a>
            <p>Authorized staff sign-in required.</p>
          </section>
        </div>
      </footer>
    </>
  );
}
