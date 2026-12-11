import { useState } from "react";

export default function App() {
  const [status] = useState("");

  return (
    <div className="page">
      <header className="masthead">
        <p className="eyebrow">Study Session Log</p>
        <h1>Remember what you studied.</h1>
        <p className="lede">
          After you study, you forget what you covered and how long it took, so the next session
          starts from zero. Write the session down before you close the book.
        </p>
      </header>
      {status ? (
        <p className="banner ok" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
