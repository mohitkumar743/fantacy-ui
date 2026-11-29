import { useState } from 'react'
import { howItWorks } from '../data/marketplace'

export default function HowItWorks() {
  const [activePath, setActivePath] = useState('need')

  return (
    <section className="how-section" id="features" aria-labelledby="how-title">
      <div className="how-heading"><h2 id="how-title">How it works</h2></div>
      <div className="path-tabs" role="tablist" aria-label="Choose how you want to use Fantacy">
        <button type="button" role="tab" id="need-tab" aria-selected={activePath === 'need'} aria-controls="how-steps" className={activePath === 'need' ? 'active' : ''} onClick={() => setActivePath('need')}>I Need Help</button>
        <button type="button" role="tab" id="give-tab" aria-selected={activePath === 'give'} aria-controls="how-steps" className={activePath === 'give' ? 'active' : ''} onClick={() => setActivePath('give')}>I Can Give Help</button>
      </div>
      <div className="how-steps" id="how-steps" role="tabpanel" aria-labelledby={`${activePath}-tab`}>
        {howItWorks[activePath].map((step, index) => (
          <div className="how-step" key={step.title}>
            <span className="step-number">{String(index + 1).padStart(2, '0')}</span>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
