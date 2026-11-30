import { benefits } from '../data/marketplace'

export default function WhyFantasy() {
  return (
    <section className="why-section" id="why-fantasy" aria-labelledby="why-title">
      <div className="why-intro"><h2 id="why-title">Why choose Fantasy?</h2></div>
      <div className="benefit-list">
        {benefits.map((benefit, index) => (
          <div className="benefit-row" key={benefit.title}>
            <span className="benefit-number">{String(index + 1).padStart(2, '0')}</span>
            <div><h3>{benefit.title}</h3><p>{benefit.description}</p></div>
          </div>
        ))}
      </div>
    </section>
  )
}
