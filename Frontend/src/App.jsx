import { useEffect, useMemo, useState } from "react";
import Header from "./components/Header";
import Notice from "./components/Notice";
import api from "./services/api";
import { clearToken, getToken, saveToken } from "./services/storage";
import { constituencyOptions, partyOptions } from "./constants/options";
import { socket } from "./services/socket";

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

const constituencyLabelById = Object.fromEntries(
  constituencyOptions.map((item) => [item.id, `${item.code} - ${item.name}`]),
);

const partyLabelById = Object.fromEntries(
  partyOptions.map((item) => [item.id, `${item.symbol} - ${item.name}`]),
);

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
  const [socketState, setSocketState] = useState("disconnected");
  const [liveResultsMap, setLiveResultsMap] = useState({});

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

  useEffect(() => {
    const handleConnect = () => {
      setSocketState("connected");
    };

    const handleDisconnect = () => {
      setSocketState("disconnected");
    };

    const handleVoteUpdate = (payload) => {
      const constituencyId = Number(payload?.constituencyId);
      const partyId = Number(payload?.partyId);
      const votes = Number(payload?.votes);

      if (
        !Number.isInteger(constituencyId) ||
        !Number.isInteger(partyId) ||
        !Number.isFinite(votes)
      ) {
        return;
      }

      const key = `${constituencyId}:${partyId}`;
      setLiveResultsMap((prev) => {
        const previousEntry = prev[key];
        const nextEntry = {
          constituencyId,
          partyId,
          votes,
          batchNumber: Number(payload?.batchNumber) || null,
          type: payload?.type || "update",
          processedAt: payload?.processedAt || new Date().toISOString(),
          delta:
            previousEntry && Number.isFinite(previousEntry.votes)
              ? votes - previousEntry.votes
              : null,
        };

        return {
          ...prev,
          [key]: nextEntry,
        };
      });
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("vote:update", handleVoteUpdate);
    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("vote:update", handleVoteUpdate);
      socket.disconnect();
    };
  }, []);

  const liveRows = useMemo(() => {
    return Object.values(liveResultsMap)
      .sort((a, b) => new Date(b.processedAt) - new Date(a.processedAt))
      .slice(0, 12);
  }, [liveResultsMap]);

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

            <article className="card reveal-up delay-1">
              <div className="card-topline">
                <h2>Live Vote Stream</h2>
                <span
                  className={
                    socketState === "connected"
                      ? "status-dot online"
                      : "status-dot offline"
                  }
                >
                  {socketState === "connected"
                    ? "Socket connected"
                    : "Socket disconnected"}
                </span>
              </div>
              <p className="card-subtitle">
                Real-time updates from the vote processing engine.
              </p>

              {liveRows.length === 0 ? (
                <p className="muted">
                  No live updates yet. Submit a batch to begin.
                </p>
              ) : (
                <div className="live-table-wrap">
                  <table className="live-table">
                    <thead>
                      <tr>
                        <th>Constituency</th>
                        <th>Party</th>
                        <th>Votes</th>
                        <th>Delta</th>
                        <th>Type</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveRows.map((item) => {
                        const rowKey = `${item.constituencyId}:${item.partyId}`;
                        return (
                          <tr key={rowKey}>
                            <td>
                              {constituencyLabelById[item.constituencyId] ||
                                `#${item.constituencyId}`}
                            </td>
                            <td>
                              {partyLabelById[item.partyId] ||
                                `#${item.partyId}`}
                            </td>
                            <td>{item.votes}</td>
                            <td>
                              {item.delta === null
                                ? "-"
                                : item.delta > 0
                                  ? `+${item.delta}`
                                  : String(item.delta)}
                            </td>
                            <td>{item.type}</td>
                            <td>
                              {new Date(item.processedAt).toLocaleTimeString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
