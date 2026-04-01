import { useEffect, useMemo, useState } from "react";
import Header from "./components/Header";
import Notice from "./components/Notice";
import api from "./services/api";
import { clearToken, getToken, saveToken } from "./services/storage";
import { constituencyOptions, partyOptions } from "./constants/options";

const initialRegister = {
  name: "",
  email: "",
  password: "",
  constituencyId: constituencyOptions[0]?.id ?? "",
};

const initialLogin = {
  email: "",
  password: "",
};

const initialResultForm = {
  constituencyId: constituencyOptions[0]?.id ?? "",
  partyId: partyOptions[0]?.id ?? "",
  votes: "",
  batchNumber: "",
  remarks: "",
};

function normalizeError(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.reason ||
    error?.message ||
    fallback
  );
}

export default function App() {
  const [authToken, setAuthToken] = useState(getToken());
  const [profile, setProfile] = useState(null);
  const [activePanel, setActivePanel] = useState(
    authToken ? "operations" : "auth",
  );

  const [registerData, setRegisterData] = useState(initialRegister);
  const [loginData, setLoginData] = useState(initialLogin);
  const [resultData, setResultData] = useState(initialResultForm);

  const [registerState, setRegisterState] = useState({
    loading: false,
    message: "",
    type: "info",
  });
  const [loginState, setLoginState] = useState({
    loading: false,
    message: "",
    type: "info",
  });
  const [profileState, setProfileState] = useState({
    loading: false,
    message: "",
    type: "info",
  });
  const [resultState, setResultState] = useState({
    loading: false,
    message: "",
    type: "info",
    eventId: "",
  });

  const authedApi = useMemo(() => {
    return {
      get: (url) =>
        api.get(url, { headers: { Authorization: `Bearer ${authToken}` } }),
      post: (url, payload) =>
        api.post(url, payload, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
    };
  }, [authToken]);

  useEffect(() => {
    if (!authToken) {
      setProfile(null);
      setActivePanel("auth");
      return;
    }

    setActivePanel("operations");
    loadProfile();
  }, [authToken]);

  async function loadProfile() {
    if (!authToken) return;

    setProfileState({
      loading: true,
      message: "Loading profile...",
      type: "info",
    });

    try {
      const response = await authedApi.get("/api/auth/profile");
      setProfile(response.data?.user || null);
      setProfileState({
        loading: false,
        message: "Officer profile loaded.",
        type: "success",
      });
    } catch (error) {
      const message = normalizeError(error, "Could not load profile");
      setProfileState({ loading: false, message, type: "error" });

      if (error?.response?.status === 401) {
        clearToken();
        setAuthToken("");
      }
    }
  }

  async function handleRegister(event) {
    event.preventDefault();

    setRegisterState({
      loading: true,
      message: "Creating officer account...",
      type: "info",
    });

    try {
      const payload = {
        ...registerData,
        constituencyId: Number(registerData.constituencyId),
      };

      await api.post("/api/auth/register", payload);

      setRegisterState({
        loading: false,
        message: "Registration complete. Login now to continue.",
        type: "success",
      });
      setRegisterData(initialRegister);
    } catch (error) {
      setRegisterState({
        loading: false,
        message: normalizeError(error, "Registration failed"),
        type: "error",
      });
    }
  }

  async function handleLogin(event) {
    event.preventDefault();

    setLoginState({ loading: true, message: "Signing in...", type: "info" });

    try {
      const response = await api.post("/api/auth/login", loginData);
      const token = response.data?.token;

      if (!token) {
        throw new Error("Token missing in login response");
      }

      saveToken(token);
      setAuthToken(token);
      setLoginState({
        loading: false,
        message: "Login successful.",
        type: "success",
      });
      setLoginData(initialLogin);
    } catch (error) {
      setLoginState({
        loading: false,
        message: normalizeError(error, "Login failed"),
        type: "error",
      });
    }
  }

  async function handleLogout() {
    if (!authToken) return;

    try {
      await authedApi.get("/api/auth/logout");
    } catch (error) {
      // Logout endpoint can fail when cookies are not being used, but local token should still be cleared.
      console.warn("Logout request failed:", error?.message);
    }

    clearToken();
    setAuthToken("");
    setProfile(null);
    setResultState({
      loading: false,
      message: "Signed out.",
      type: "info",
      eventId: "",
    });
  }

  async function handleResultSubmit(event) {
    event.preventDefault();

    setResultState({
      loading: true,
      message: "Submitting batch to Kafka pipeline...",
      type: "info",
      eventId: "",
    });

    try {
      const payload = {
        constituencyId: Number(resultData.constituencyId),
        partyId: Number(resultData.partyId),
        votes: Number(resultData.votes),
        batchNumber: Number(resultData.batchNumber),
        remarks: resultData.remarks.trim() || undefined,
      };

      const response = await authedApi.post("/results/submit", payload);

      setResultState({
        loading: false,
        message: response.data?.message || "Result accepted",
        type: "success",
        eventId: response.data?.eventId || "",
      });

      setResultData((prev) => ({
        ...initialResultForm,
        constituencyId: prev.constituencyId,
        partyId: prev.partyId,
      }));
    } catch (error) {
      const message = normalizeError(error, "Submission failed");
      setResultState({
        loading: false,
        message,
        type: "error",
        eventId: "",
      });
    }
  }

  return (
    <div className="app-shell">
      <div className="bg-shape bg-one" />
      <div className="bg-shape bg-two" />

      <main className="layout">
        <Header isAuthed={Boolean(authToken)} onLogout={handleLogout} />

        <section className="tabs">
          <button
            className={activePanel === "auth" ? "tab active" : "tab"}
            onClick={() => setActivePanel("auth")}
            type="button"
          >
            Authentication
          </button>
          <button
            className={activePanel === "operations" ? "tab active" : "tab"}
            onClick={() => setActivePanel("operations")}
            type="button"
          >
            Result Operations
          </button>
        </section>

        {activePanel === "auth" && (
          <section className="panel-grid">
            <article className="card reveal-up">
              <h2>Create Polling Officer</h2>
              <p className="card-subtitle">
                One officer can be mapped to one constituency.
              </p>

              <form onSubmit={handleRegister} className="stack-form">
                <label>
                  Full Name
                  <input
                    type="text"
                    required
                    value={registerData.name}
                    onChange={(event) =>
                      setRegisterData((prev) => ({
                        ...prev,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Deependra Kumar"
                  />
                </label>

                <label>
                  Email
                  <input
                    type="email"
                    required
                    value={registerData.email}
                    onChange={(event) =>
                      setRegisterData((prev) => ({
                        ...prev,
                        email: event.target.value,
                      }))
                    }
                    placeholder="officer@election.gov"
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={registerData.password}
                    onChange={(event) =>
                      setRegisterData((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                  />
                </label>

                <label>
                  Constituency
                  <select
                    required
                    value={registerData.constituencyId}
                    onChange={(event) =>
                      setRegisterData((prev) => ({
                        ...prev,
                        constituencyId: event.target.value,
                      }))
                    }
                  >
                    {constituencyOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code} - {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  className="primary-btn"
                  type="submit"
                  disabled={registerState.loading}
                >
                  {registerState.loading ? "Creating..." : "Register Officer"}
                </button>
              </form>

              <Notice type={registerState.type}>{registerState.message}</Notice>
            </article>

            <article className="card reveal-up delay-1">
              <h2>Officer Login</h2>
              <p className="card-subtitle">
                Use credentials to access profile and submit batches.
              </p>

              <form onSubmit={handleLogin} className="stack-form">
                <label>
                  Email
                  <input
                    type="email"
                    required
                    value={loginData.email}
                    onChange={(event) =>
                      setLoginData((prev) => ({
                        ...prev,
                        email: event.target.value,
                      }))
                    }
                    placeholder="officer@election.gov"
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    required
                    value={loginData.password}
                    onChange={(event) =>
                      setLoginData((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                  />
                </label>

                <button
                  className="primary-btn"
                  type="submit"
                  disabled={loginState.loading}
                >
                  {loginState.loading ? "Authenticating..." : "Login"}
                </button>
              </form>

              <Notice type={loginState.type}>{loginState.message}</Notice>
            </article>
          </section>
        )}

        {activePanel === "operations" && (
          <section className="panel-grid operations-grid">
            <article className="card reveal-up">
              <div className="card-topline">
                <h2>Authenticated Profile</h2>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={loadProfile}
                >
                  Refresh
                </button>
              </div>
              <p className="card-subtitle">
                Protected endpoint: GET /api/auth/profile
              </p>

              {profile ? (
                <dl className="profile-list">
                  <div>
                    <dt>ID</dt>
                    <dd>{profile.id}</dd>
                  </div>
                  <div>
                    <dt>Name</dt>
                    <dd>{profile.name}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{profile.email}</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{new Date(profile.createdAt).toLocaleString()}</dd>
                  </div>
                </dl>
              ) : (
                <p className="muted">No profile loaded yet.</p>
              )}

              <Notice type={profileState.type}>{profileState.message}</Notice>
            </article>

            <article className="card reveal-up delay-1">
              <h2>Submit Vote Batch</h2>
              <p className="card-subtitle">
                Sends an async event to Kafka via POST /results/submit.
              </p>

              <form onSubmit={handleResultSubmit} className="stack-form">
                <label>
                  Constituency
                  <select
                    required
                    value={resultData.constituencyId}
                    onChange={(event) =>
                      setResultData((prev) => ({
                        ...prev,
                        constituencyId: event.target.value,
                      }))
                    }
                  >
                    {constituencyOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code} - {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Party
                  <select
                    required
                    value={resultData.partyId}
                    onChange={(event) =>
                      setResultData((prev) => ({
                        ...prev,
                        partyId: event.target.value,
                      }))
                    }
                  >
                    {partyOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.symbol} - {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="split-field">
                  <label>
                    Votes
                    <input
                      type="number"
                      min={1}
                      required
                      value={resultData.votes}
                      onChange={(event) =>
                        setResultData((prev) => ({
                          ...prev,
                          votes: event.target.value,
                        }))
                      }
                      placeholder="12450"
                    />
                  </label>

                  <label>
                    Batch Number
                    <input
                      type="number"
                      min={1}
                      required
                      value={resultData.batchNumber}
                      onChange={(event) =>
                        setResultData((prev) => ({
                          ...prev,
                          batchNumber: event.target.value,
                        }))
                      }
                      placeholder="1"
                    />
                  </label>
                </div>

                <label>
                  Remarks (Optional)
                  <textarea
                    rows={3}
                    value={resultData.remarks}
                    onChange={(event) =>
                      setResultData((prev) => ({
                        ...prev,
                        remarks: event.target.value,
                      }))
                    }
                    placeholder="Second machine tally cross-check completed."
                  />
                </label>

                <button
                  className="primary-btn"
                  type="submit"
                  disabled={resultState.loading || !authToken}
                >
                  {resultState.loading
                    ? "Submitting..."
                    : "Submit Result Batch"}
                </button>
              </form>

              <Notice type={resultState.type}>{resultState.message}</Notice>
              {resultState.eventId && (
                <p className="event-id">Event ID: {resultState.eventId}</p>
              )}
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
