/**
 * Presentation of the staff sign-in folio. It holds no auth state, calls no auth client and owns no
 * handler: `LoginClient` supplies the values and callbacks, so every state (idle, auth not ready,
 * signing in, verifying an existing session, failed) can be rendered from plain props.
 */
'use client';

import React, { useState, type FormEventHandler, type RefObject } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faBookOpen,
  faEye,
  faEyeSlash,
  faLayerGroup,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons';

void React;

export const LOGIN_ERROR_ID = 'admin-login-error';
export const LOGIN_STATUS_ID = 'admin-login-status';

/** The one polite line that explains why the form is not ready to submit, or null when it is. */
export function loginStatusMessage({
  ready,
  busy,
  signedIn,
  error,
}: {
  readonly ready: boolean;
  readonly busy: boolean;
  readonly signedIn: boolean;
  readonly error: string | null;
}): string | null {
  if (error) return null;
  if (signedIn) return 'Checking your staff access…';
  if (busy) return 'Signing in…';
  if (!ready) return 'Preparing sign-in…';
  return null;
}

/** Announced once and marked busy, so the wait for the sign-in form is not silent. */
export function LoginFallback() {
  return (
    <main className="admin-login" id="main" aria-busy="true">
      <div className="admin-login__stage">
        <div className="admin-login__panel admin-login__panel--loading">
          <p className="admin-login__eyebrow">BlackStory Admin</p>
          <p className="admin-login__status" role="status">
            Loading sign-in…
          </p>
        </div>
      </div>
    </main>
  );
}

const STUDIO_PILLARS = [
  {
    icon: faLayerGroup,
    title: 'Multi-layout Editorial Studio',
    detail: 'Seven publication templates with live preview, media rights, and evidence blocks.',
  },
  {
    icon: faBookOpen,
    title: 'Evidence-first verification',
    detail: 'Corroborate primary sources, review research packets, and track citation health.',
  },
  {
    icon: faShieldHalved,
    title: 'Signed archive releases',
    detail: 'Audited revisions, scheduled publications, and atomic public release snapshots.',
  },
] as const;

export function LoginPanel({
  email,
  password,
  error,
  busy,
  ready,
  signedIn,
  emailRef,
  passwordRef,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: {
  readonly email: string;
  readonly password: string;
  readonly error: string | null;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly signedIn: boolean;
  readonly emailRef: RefObject<HTMLInputElement>;
  readonly passwordRef: RefObject<HTMLInputElement>;
  readonly onEmailChange: (value: string) => void;
  readonly onPasswordChange: (value: string) => void;
  readonly onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const status = loginStatusMessage({ ready, busy, signedIn, error });
  const linked = error ? { 'aria-describedby': LOGIN_ERROR_ID, 'aria-invalid': true as const } : {};
  const fieldsLocked = busy || signedIn;
  const submitDisabled = fieldsLocked || !ready || !email || !password;

  return (
    <main className="admin-login" id="main">
      <div className="admin-login__stage">
        <aside className="admin-login__showcase" aria-label="BlackStory editorial workspace">
          <div className="admin-login__bands" aria-hidden="true">
            <span className="admin-login__band admin-login__band--sand" />
            <span className="admin-login__band admin-login__band--copper" />
          </div>
          <div className="admin-login__showcase-inner">
            <div className="admin-login__showcase-head">
              {/* eslint-disable-next-line @next/next/no-img-element -- static brand lockup artwork */}
              <img
                src="/brand/lockup-dark.svg"
                alt="BlackStory"
                className="admin-login__brand"
                width={200}
                height={112}
              />
              <p className="admin-login__showcase-kicker">Editorial Studio & Archive Operations</p>
              <p className="admin-login__showcase-headline">History, pinned to place.</p>
              <p className="admin-login__showcase-sub">People. Places. Evidence. Context.</p>
            </div>

            <ul className="admin-login__pillars">
              {STUDIO_PILLARS.map((pillar) => (
                <li key={pillar.title} className="admin-login__pillar">
                  <span className="admin-login__pillar-icon" aria-hidden="true">
                    <FontAwesomeIcon icon={pillar.icon} />
                  </span>
                  <div className="admin-login__pillar-copy">
                    <strong>{pillar.title}</strong>
                    <span>{pillar.detail}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="admin-login__showcase-foot">
              <span>Restricted staff console</span>
              <Link href="/stories" className="admin-login__public-link">
                Visit public archive
              </Link>
            </div>
          </div>
        </aside>

        <section className="admin-login__panel" aria-labelledby="admin-login-title">
          <div className="admin-login__panel-inner">
            <p className="admin-login__eyebrow">Staff sign-in</p>
            <h1 className="admin-login__title" id="admin-login-title">
              Sign in
            </h1>
            <p className="admin-login__lede">
              Use your staff account to write stories, review research, and manage releases.
            </p>

            {error ? (
              <p className="admin-login__alert" id={LOGIN_ERROR_ID} role="alert">
                {error}
              </p>
            ) : null}

            {/* POST, never the default GET: if a native submit ever fires before hydration, the
                password goes in a request body to this origin, not into a URL, history or logs. */}
            <form
              className="admin-login__form"
              method="post"
              onSubmit={onSubmit}
              noValidate
              aria-busy={fieldsLocked}
            >
              <div className="admin-login__field">
                <label className="admin-login__label" htmlFor="admin-email">
                  Email
                </label>
                <input
                  id="admin-email"
                  ref={emailRef}
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@blackstory.org"
                  required
                  className="admin-login__input"
                  value={email}
                  onChange={(event) => onEmailChange(event.target.value)}
                  disabled={fieldsLocked}
                  {...linked}
                />
              </div>

              <div className="admin-login__field">
                <label className="admin-login__label" htmlFor="admin-password">
                  Password
                </label>
                <div className="admin-login__password-wrap">
                  <input
                    id="admin-password"
                    ref={passwordRef}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    minLength={8}
                    className="admin-login__input admin-login__input--password"
                    value={password}
                    onChange={(event) => onPasswordChange(event.target.value)}
                    disabled={fieldsLocked}
                    {...linked}
                  />
                  <button
                    type="button"
                    className="admin-login__password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={fieldsLocked}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="admin-login__actions">
                {/* Always mounted so the live region exists before its text changes. */}
                <p className="admin-login__status" id={LOGIN_STATUS_ID} role="status">
                  {status}
                </p>
                {/* Gated on `ready` as well: the fields are live before the auth client is, but a
                    sign-in cannot run until it is. */}
                <button
                  type="submit"
                  className="admin-login__submit"
                  disabled={submitDisabled}
                  aria-describedby={LOGIN_STATUS_ID}
                >
                  <span>{busy ? 'Signing in…' : 'Sign in'}</span>
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="admin-login__submit-icon"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
