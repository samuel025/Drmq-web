import { CodeBlock } from '../components/CodeBlock';

const H2 = 'text-2xl font-semibold text-slate-100 mt-10 mb-4';

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg overflow-x-auto mb-8">
      <table className="w-full text-sm text-left">
        <thead>
          <tr className="border-b border-slate-700/50 text-slate-400">
            {head.map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-700/50">
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => <td key={i} className={i === 0 ? 'px-4 py-3 font-mono text-cyan-400 whitespace-nowrap' : 'px-4 py-3 text-slate-300'}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Docker() {
  return (
    <div>
      <div className="inline-block text-xs font-mono tracking-widest text-cyan-500 border border-cyan-500/30 bg-cyan-500/10 rounded px-3 py-1 mb-4">
        DOCKER
      </div>
      <h1 className="text-4xl font-bold text-white mb-6">Run DRMQ with Docker</h1>
      <p className="text-lg text-slate-300 mb-8 leading-relaxed">
        You can run DRMQ without installing Java or Maven. The repository ships a <code>Dockerfile</code>, a compose file for one broker with the dashboard, and a compose file for a 3-node Raft cluster.
      </p>

      <h2 className={H2}>Images</h2>
      <Table head={['Image', 'What it is']} rows={[
        ['0xuell/drmq:latest', 'The broker, on a Java 21 JRE'],
        ['0xuell/drmq-dashboard:latest', 'The telemetry dashboard, served by Nginx'],
      ]} />
      <p className="text-slate-300 mb-4 leading-relaxed">You can also build the broker image yourself from the repository root:</p>
      <CodeBlock language="bash" code={`docker build -t drmq .`} />

      <h2 className={H2}>Ports</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">Each broker listens on four ports. Three of them come from the base <code>PORT</code>.</p>
      <Table head={['Port', 'Default', 'Purpose']} rows={[
        ['PORT', '9092', 'Client connections and traffic between brokers'],
        ['PORT + 200', '9292', 'WebSocket feed for the dashboard'],
        ['PORT + 300', '9392', 'Admin HTTP API'],
        ['METRICS_PORT', '9096', 'Prometheus /metrics'],
      ]} />

      <h2 className={H2}>Run One Broker</h2>
      <CodeBlock language="bash" code={`docker run -d \\
  --name drmq \\
  -p 9092:9092 \\
  -p 9096:9096 \\
  -p 9292:9292 \\
  -p 9392:9392 \\
  -v drmq-data:/data \\
  -e NODE_ID=standalone \\
  -e PORT=9092 \\
  0xuell/drmq:latest`} />
      <p className="text-slate-300 mb-8 leading-relaxed">
        The named volume <code>drmq-data</code> holds the broker's data under <code>/data</code>. Remove the volume and the data is gone. Keep it and the broker picks up where it stopped when you start the container again.
      </p>

      <h2 className={H2}>One Broker and the Dashboard</h2>
      <CodeBlock language="bash" code={`docker compose up -d`} />
      <p className="text-slate-300 mb-8 leading-relaxed">
        This starts the broker and the dashboard, which waits for the broker's health check. Open <strong>http://localhost:8088</strong>. The dashboard connects to the broker's WebSocket port on its own.
      </p>

      <h2 className={H2}>A 3-Node Cluster</h2>
      <CodeBlock language="bash" code={`docker compose -f docker-compose.cluster.yml up -d`} />
      <p className="text-slate-300 mb-4 leading-relaxed">
        This starts three brokers on one Docker network. Inside the network they use the same ports and reach each other by container name (<code>drmq-1</code>, <code>drmq-2</code>, <code>drmq-3</code>). Docker maps each one to a different port on your machine:
      </p>
      <Table head={['Node', 'Client port', 'Metrics port', 'Dashboard WebSocket port']} rows={[
        ['drmq-1', '9092', '9096', '9292'],
        ['drmq-2', '9093', '9097', '9293'],
        ['drmq-3', '9094', '9098', '9294'],
      ]} />
      <p className="text-slate-300 mb-8 leading-relaxed">
        The dashboard at <strong>http://localhost:8088</strong> reads all three WebSocket ports and shows one cluster view.
      </p>

      <h2 className={H2}>Connect Clients</h2>
      <h3 className="text-xl font-semibold text-slate-200 mt-6 mb-3">From your machine</h3>
      <p className="text-slate-300 mb-4 leading-relaxed">Give the client every broker's published port:</p>
      <CodeBlock language="java" code={`DRMQProducer producer = new DRMQProducer("localhost:9092,localhost:9093,localhost:9094");`} />
      <p className="text-slate-300 mb-6 leading-relaxed">
        A broker that is not the leader answers with the leader's address as written in <code>PEERS</code>, for example <code>drmq-2:9092</code>. Your machine cannot resolve that name, so the client moves on to the next address in your list until it reaches the leader. List all of them.
      </p>
      <h3 className="text-xl font-semibold text-slate-200 mt-6 mb-3">From another container</h3>
      <p className="text-slate-300 mb-4 leading-relaxed">On the same Docker network, use the container names and the internal port:</p>
      <CodeBlock language="java" code={`DRMQProducer producer = new DRMQProducer("drmq-1:9092,drmq-2:9092,drmq-3:9092");`} />
      <p className="text-slate-300 mb-8 leading-relaxed">Redirects to the leader work as they do outside Docker, because the names resolve.</p>

      <h2 className={H2}>Environment Variables</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">The image's entrypoint turns these variables into the broker's command-line flags.</p>
      <Table head={['Variable', 'Default', 'Description']} rows={[
          ['NODE_ID', 'standalone', 'Unique node identifier'],
          ['PORT', '9092', 'Base port for clients and Raft'],
          ['ADVERTISED_HOST', 'container hostname', 'Name or address other brokers and clients are told to use for this broker'],
          ['WS_PORT', 'PORT + 200', 'Override the WebSocket port'],
          ['DATA_DIR', '/data', 'Data directory'],
          ['PEERS', 'none', 'The other brokers as id:host:port, comma separated, for example 2:drmq-2:9092,3:drmq-3:9092'],
          ['METRICS_ENABLED', 'true', 'Serve Prometheus metrics'],
          ['METRICS_PORT', '9096', 'Metrics port'],
          ['METRICS_PATH', '/metrics', 'Metrics path'],
          ['RAFT_FSYNC_ENABLED', 'true', 'Fsync the Raft log before acknowledging'],
          ['LOG_SEGMENT_FSYNC', 'false', 'Fsync message log segments'],
          ['RAFT_COMPACT_THRESHOLD', '1000', 'Raft log entries before compaction'],
          ['MAX_DELIVERIES', '5', 'Delivery attempts before a message goes to the dead-letter queue'],
          ['DLQ_TOPIC_PREFIX', 'dlq.', 'Dead-letter topic prefix'],
          ['S3_ARCHIVE_BUCKET', 'none', 'S3 or MinIO bucket for tiered storage'],
          ['S3_ARCHIVE_REGION', 'us-east-1', 'Region for tiered storage'],
          ['S3_ARCHIVE_ENDPOINT', 'none', 'Custom endpoint, for MinIO'],
          ['TLS_CERT', 'none', 'Path inside the container to the certificate chain; turns TLS on'],
          ['TLS_KEY', 'none', 'Path to the PKCS#8 private key'],
          ['TLS_TRUST_CERT', 'JVM trust store', 'Certificates trusted when connecting to peers'],
          ['DRMQ_AUTH_TOKEN', 'none', 'Shared secret for every client and peer. The broker reads it directly, so it never shows in the process list'],
          ['DRMQ_PEER_TOKEN', 'none', 'A second secret only the brokers know. When set, Raft messages are accepted only from connections that present it, so a client cannot act as a broker. Use the same value on every broker'],
          ['JAVA_OPTS', '-Xms256m -Xmx2g -XX:+UseG1GC', 'JVM flags'],
        ]} />

      <h2 className={H2}>Brokers on Different Machines</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Set <code>ADVERTISED_HOST</code> to the machine's address and list the other brokers by their external addresses:
      </p>
      <CodeBlock language="yaml" code={`services:
  drmq-1:
    image: 0xuell/drmq:latest
    ports:
      - "9092:9092"
      - "9096:9096"
      - "9292:9292"
    environment:
      NODE_ID: "1"
      PORT: "9092"
      ADVERTISED_HOST: "10.0.1.10"
      PEERS: "2:10.0.1.11:9092,3:10.0.1.12:9092"`} />
      <p className="text-slate-300 mb-8 leading-relaxed">
        Because <code>PEERS</code> holds addresses your clients can reach, a redirect to the leader works from outside Docker too.
      </p>

      <h2 className={H2}>TLS and a Shared Token</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Mount the certificate and key, and set the same variables on every broker together. See <a href="#/docs/security" className="text-cyan-400 hover:underline">Security</a> for the full walkthrough.
      </p>
      <CodeBlock language="yaml" code={`    environment:
      DRMQ_AUTH_TOKEN: "\${DRMQ_AUTH_TOKEN}"
      DRMQ_PEER_TOKEN: "\${DRMQ_PEER_TOKEN}"
      TLS_CERT: /certs/cert.pem
      TLS_KEY: /certs/key-pkcs8.pem
      TLS_TRUST_CERT: /certs/cert.pem
    volumes:
      - ./certs:/certs:ro`} />
      <p className="text-slate-300 mb-8 leading-relaxed">
        In a cluster the certificate must be valid for the container names (<code>drmq-1</code>, <code>drmq-2</code>, <code>drmq-3</code>) as well as the names clients use.
      </p>

      <h2 className={H2}>The Dashboard Behind Docker</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">The dashboard decides which broker WebSocket addresses to use in this order:</p>
      <ol className="list-decimal list-inside text-slate-300 space-y-2 mb-6 ml-2">
        <li>The <code>?ws=</code> query parameter, for example <code>http://localhost:8088?ws=ws://broker1:9292,ws://broker2:9293</code>. It is saved in the browser.</li>
        <li>The value saved from the last <code>?ws=</code>.</li>
        <li><code>VITE_WEBSOCKET_URLS</code>, baked in when you build the dashboard image.</li>
        <li>A guess from the page's host name, on ports 9292, 9293 and 9294.</li>
      </ol>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Brokers also tell the dashboard where they think each peer's WebSocket is. Behind Docker port mapping that address is not one your browser can reach, so the dashboard gives up on it after five tries and marks the broker <strong>no feed</strong>. Give it addresses your browser can reach with <code>?ws=</code> or <code>VITE_WEBSOCKET_URLS</code>.
      </p>
      <CodeBlock language="bash" code={`docker build \\
  --build-arg VITE_WEBSOCKET_URLS=ws://my-broker:9292 \\
  -t my-org/drmq-dashboard:latest \\
  ./drmq-dashboard`} />
    </div>
  );
}
