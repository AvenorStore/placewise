import { FormEvent, useEffect, useState } from "react";
import { getActiveAdminSession, signInAdmin } from "../services/adminAuth";
import styles from "./AdminLogin.module.css";

type AdminLoginProps = {
  restaurantName: string;
};

function AdminLogin({ restaurantName }: AdminLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const session = await getActiveAdminSession();

      if (!active) {
        return;
      }

      if (session) {
        window.location.replace("/admin");
        return;
      }

      setIsCheckingSession(false);
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await signInAdmin(email.trim(), password);
      window.location.assign("/admin");
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Login fehlgeschlagen.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.loginShell}>
      <form className={styles.loginCard} onSubmit={submitLogin}>
        <div className={styles.header}>
          <span>Interner Bereich</span>
          <h1>Visual Booking</h1>
          <p>
            Interne Verwaltung fuer Kunden, Widgets, Floorplans und
            Reservierungen. Demo: {restaurantName}.
          </p>
        </div>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}

        <label className={styles.field}>
          <span>E-Mail</span>
          <input
            autoComplete="email"
            disabled={isCheckingSession || isSubmitting}
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>

        <label className={styles.field}>
          <span>Passwort</span>
          <input
            autoComplete="current-password"
            disabled={isCheckingSession || isSubmitting}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>

        <button
          className={styles.submitButton}
          disabled={isCheckingSession || isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Anmeldung laeuft..." : "Einloggen"}
        </button>
      </form>
    </main>
  );
}

export default AdminLogin;
