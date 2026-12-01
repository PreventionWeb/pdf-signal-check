import React from 'react';

import { samples } from './sample-choices.js';

/**
 * Sample reports as native Mangrove horizontal book cards. The title is a button because choosing a sample starts a
 * check; the published card API only accepts links. Labels describe how each sample was prepared, not its result.
 */
export function Samples({ disabled, onChoose }) {
  return (
    <section className="sample-section" aria-labelledby="sample-title">
      <h2 id="sample-title" tabIndex={-1}>Or try a sample report</h2>
      <p className="sample-intro">The same fictional annual report, prepared eight different ways. See how a clear-looking page can still lose meaning and what better preparation changes.</p>
      <ul className="sample-cards">
        {samples.map(sample => (
          <li key={sample.id}>
            <article className={`mg-card mg-card__hc mg-card-book__hc sample-card ${disabled ? 'is-disabled' : ''}`}>
              <div className="mg-card__visual">
                <img src={`./images/samples/${sample.id}.svg`} alt="" className="mg-card__image" width="300" height="400" />
              </div>
              <div className="mg-card__content">
                <div className="mg-card__meta"><span className="mg-card__label">Sample</span></div>
                <header className="mg-card__title">
                  <button type="button" className="sample-card-button" disabled={disabled}
                    aria-label={`Check sample: ${sample.title}`} onClick={() => onChoose(`./samples/${sample.id}.pdf`)}>
                    {sample.title}
                  </button>
                </header>
                <p className="mg-card__summary">{sample.description}</p>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
