import { CodeBlock } from '../components/CodeBlock';

export function Security() {
  return (
    <div>
      <h1 className="text-4xl font-bold text-white mb-6">Security: TLS and Authentication</h1>

      <p className="text-lg text-slate-300 mb-8 leading-relaxed">
        DRMQ can encrypt connections with TLS and require a shared token from every client and every other broker.
        Both are off by default, so an existing deployment behaves as before until you turn them on.
      </p>

      <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mb-8">
        <p className="text-sm text-amber-200/80 leading-relaxed">
          <strong>Enable it on every broker together.</strong> A broker that requires a token refuses peers that do not send one, so
          restarting brokers one at a time splits the cluster until the last one has the same settings.
        </p>
      </div>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">What it protects</h2>
      <ul className="list-disc list-inside text-slate-300 space-y-2 mb-8 ml-2">
        <li><strong>TLS</strong> encrypts the broker port, which carries client traffic and the traffic between brokers (Raft votes, log replication and snapshots).</li>
        <li><strong>The token</strong> must be the first thing a connection sends. Anything else gets an error and the connection is closed, so a stranger cannot produce, consume, change offsets or send Raft messages.</li>
        <li><strong>The admin HTTP API</strong> (port + 300, used by the dashboard) accepts the same token as <code>Authorization: Bearer &lt;token&gt;</code>.</li>
      </ul>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">1. Make a certificate</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Clients check that the certificate is valid for the host name they connect to, and brokers do the same for the
        host names in <code>--peers</code>. List every such name in <code>subjectAltName</code>.
      </p>
      <CodeBlock language="bash" code={`# One certificate valid for every name your brokers and clients use to reach them
openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 \\
  -subj "/CN=drmq" -addext "subjectAltName=DNS:broker1,DNS:broker2,DNS:broker3,DNS:localhost,IP:127.0.0.1"

# The broker reads the key as PKCS#8
openssl pkcs8 -topk8 -nocrypt -in key.pem -out key-pkcs8.pem`} />

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">2. Start the brokers</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Give every broker the same token and a certificate. <code>--tls-trust-cert</code> tells a broker which
        certificates to trust when it connects to its peers: the shared certificate, or your CA. Without it a broker only trusts
        certificates from public authorities, so a self-signed or private-CA setup needs it.
      </p>
      <CodeBlock language="bash" code={`export DRMQ_AUTH_TOKEN='a-long-random-string'
java -jar drmq-broker.jar --node-id b1 --port 9092 --data-dir /var/lib/drmq \\
  --peers b2:broker2:9092,b3:broker3:9092 \\
  --tls-cert cert.pem --tls-key key-pkcs8.pem --tls-trust-cert cert.pem`} />
      <p className="text-slate-300 mt-4 mb-4 leading-relaxed">
        Prefer the <code>DRMQ_AUTH_TOKEN</code> environment variable: a token given with <code>--auth-token</code> is visible in the process list.
        In a properties file the keys are <code>tls.cert</code>, <code>tls.key</code>, <code>tls.trust.cert</code> and <code>auth.token</code>.
      </p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Docker</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        The image maps <code>TLS_CERT</code>, <code>TLS_KEY</code> and <code>TLS_TRUST_CERT</code> to the flags above, and the broker reads <code>DRMQ_AUTH_TOKEN</code> directly.
        Mount the certificate files and set the same values on every container:
      </p>
      <CodeBlock language="yaml" code={`    environment:
      DRMQ_AUTH_TOKEN: "\${DRMQ_AUTH_TOKEN}"
      TLS_CERT: /certs/cert.pem
      TLS_KEY: /certs/key-pkcs8.pem
      TLS_TRUST_CERT: /certs/cert.pem
    volumes:
      - ./certs:/certs:ro`} />
      <p className="text-slate-300 mt-4 mb-4 leading-relaxed">These variables are in images built from the release after v1.3.0.</p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">3. Connect clients</h2>
      <h3 className="text-lg font-semibold text-slate-200 mt-6 mb-3">Java</h3>
      <CodeBlock language="java" code={`// import com.drmq.protocol.security.ConnectionSecurity;
ConnectionSecurity security =
    ConnectionSecurity.tlsTrusting(Path.of("cert.pem"), "a-long-random-string");

DRMQProducer producer = new DRMQProducer("broker1:9092,broker2:9092,broker3:9092");
producer.setSecurity(security);
producer.connect();

DRMQConsumer consumer = new DRMQConsumer("broker1:9092,broker2:9092,broker3:9092", "orders-group");
consumer.setSecurity(security);
consumer.connect();`} />
      <h3 className="text-lg font-semibold text-slate-200 mt-6 mb-3">Go</h3>
      <CodeBlock language="go" code={`pool := x509.NewCertPool()
pem, _ := os.ReadFile("cert.pem")
pool.AppendCertsFromPEM(pem)

producer, err := drmq.NewProducer(drmq.ProducerConfig{
    BootstrapServers: "broker1:9092,broker2:9092,broker3:9092",
    TLSConfig:        &tls.Config{RootCAs: pool},
    AuthToken:        "a-long-random-string",
})
// A refused token returns an error that satisfies errors.Is(err, drmq.ErrAuthenticationFailed).`} />
      <h3 className="text-lg font-semibold text-slate-200 mt-6 mb-3">Python</h3>
      <CodeBlock language="python" code={`import ssl
from drmq_client import DRMQProducer, DRMQConsumer

context = ssl.create_default_context(cafile="cert.pem")
producer = DRMQProducer("broker1:9092,broker2:9092", ssl_context=context, auth_token="a-long-random-string")
consumer = DRMQConsumer("broker1:9092,broker2:9092", group_id="orders-group",
                        ssl_context=context, auth_token="a-long-random-string")
# A refused token raises DRMQAuthenticationError.`} />
      <h3 className="text-lg font-semibold text-slate-200 mt-6 mb-3">TypeScript</h3>
      <CodeBlock language="typescript" code={`import * as fs from 'fs';
import { DRMQProducer, DRMQConsumer } from 'drmq-ts-client';

const security = { tls: { ca: fs.readFileSync('cert.pem') }, authToken: 'a-long-random-string' };
const producer = new DRMQProducer('broker1:9092,broker2:9092', security);
const consumer = new DRMQConsumer('broker1:9092,broker2:9092', 'orders-group', 'consumer-1', security);
// A refused token rejects with DRMQAuthenticationError.`} />
      <p className="text-slate-300 mt-4 mb-4 leading-relaxed">
        A refused token fails at once. Clients do not retry it, because every broker would refuse it too. TLS and the token are
        independent: you can use either alone.
      </p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Admin API and the dashboard</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        With <code>--auth-token</code> set, that token is the only one the admin API accepts. Without it the API still
        requires a bearer token, but the built-in value (<code>admin-secret-token</code>, or the <code>drmq.admin.token</code> system
        property) is public, so set <code>--auth-token</code> on any broker that anyone else can reach.
        The dashboard's Topics and Consumers pages send the token saved in your browser and show a field to enter it when the broker asks.
      </p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">What it does not do</h2>
      <ul className="list-disc list-inside text-slate-300 space-y-2 mb-8 ml-2">
        <li>There is one shared token, not per-client identities, and no per-topic permissions.</li>
        <li>The admin HTTP API and the dashboard WebSocket are plain HTTP and WebSocket even when TLS is on, so the admin token travels unencrypted. Reach them over a private network or put a TLS proxy in front.</li>
        <li>The dashboard WebSocket (port + 200) and the Prometheus metrics port stay open. They carry rates, latencies and node status, not message contents.</li>
        <li>Certificates and the token are read at startup, so changing them needs a restart.</li>
      </ul>
    </div>
  );
}
