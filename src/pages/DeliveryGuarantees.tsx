import { CodeBlock } from '../components/CodeBlock';

export function DeliveryGuarantees() {
  return (
    <div>
      <div className="inline-block text-xs font-mono tracking-widest text-cyan-500 border border-cyan-500/30 bg-cyan-500/10 rounded px-3 py-1 mb-4">
        DELIVERY GUARANTEES
      </div>
      <h1 className="text-4xl font-bold text-white mb-6">Commits, NACKs, and DLQs</h1>
      <p className="text-lg text-slate-300 mb-8 leading-relaxed">
        DRMQ provides <strong>at-least-once delivery</strong> for consumers operating in group mode. The broker guarantees that every acknowledged message will reach a consumer in the group at least one time, but it does not eliminate the possibility of a message arriving more than once.
      </p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Producer Retries Do Not Create Duplicates</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Producers number every message with a producer id and a sequence. The leader keeps the numbers of what it has stored, so a resend after a crash, a failover or a lost acknowledgement is recognised: nothing is stored, and the answer carries the offset of the first copy. This is on by default in all four clients, and a send is retried for up to a delivery timeout (30 seconds by default) before its error reaches your code. Atomic sends across topics are numbered the same way.
      </p>
      <ul className="list-disc list-inside text-slate-300 space-y-2 mb-8 ml-2">
        <li>A producer process that restarts gets a new producer id, so a message it was still retrying when it died can be stored again.</li>
        <li>The broker remembers the most recent sequence numbers of each producer and topic (up to 8,192), not all of them. A broker that catches up through a snapshot receives the most recent 2,048 of each from the leader, so it recognises recent resends but not older ones. A leader on an older version does not send them, and the broker then starts with none.</li>
        <li>A single broker (started without <code>--peers</code>) rebuilds its record of sequence numbers from its log at startup, so a restart does not make a resend look new. Messages written by an older version carry no producer id and cannot be matched.</li>
        <li>On a single broker, an atomic send across several topics is not crash-safe: a crash in the middle can leave it stored in some topics and not others, and the retry then fills in the rest. In a cluster the whole request is one replicated entry.</li>
        <li>Upgrade every broker before relying on it. A broker on an older version does not record the numbers.</li>
        <li>Delivery to consumers is still at-least-once.</li>
      </ul>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Read, Process, Write</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        A pipeline that reads one topic and writes results to another can produce two outputs for one input: it writes the output, crashes before committing, and the input is delivered again. <code>sendDerived</code> numbers the output by the input it came from, so the second output is recognised and stored once. It is available in the Java, Go, Python and TypeScript clients, and the number it produces is the same in all four.
      </p>
      <CodeBlock
        language="java"
        code={`for (DRMQConsumer.ConsumedMessage msg : consumer.poll(100, 300)) {\n    byte[] result = transform(msg.payload());\n    producer.sendDerived("invoices", result, null, "billing:orders", msg.offset()).get();\n    consumer.commit("orders", msg.offset() + 1);\n}`}
      />
      <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mb-8">
        <p className="text-sm text-amber-200/80 leading-relaxed">
          This de-duplicates what is written into DRMQ only. Anything else your code does while processing, such as sending an email or writing to a database, happens again when the input is redelivered. Each input may produce at most one output per topic, and the cluster remembers only recent inputs, so it protects against redelivery, not against reprocessing a long history.
        </p>
      </div>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">At-Least-Once Delivery</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        A duplicate delivery happens when:
      </p>
      <ol className="list-decimal list-inside text-slate-300 space-y-2 mb-8 ml-2">
        <li>The broker dispatches a message and the consumer begins processing it.</li>
        <li>The consumer crashes (or its network drops) before calling <code>commit()</code>.</li>
        <li>The broker's lease for that message expires and it requeues the message.</li>
        <li>Another consumer polls and receives it again.</li>
      </ol>
      <p className="text-slate-300 mb-8 leading-relaxed">
        The solution is to write <strong>idempotent</strong> consumers.
      </p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">How `commit()` Prevents Redelivery</h2>
      <CodeBlock 
        language="java"
        code={`for (DRMQConsumer.ConsumedMessage msg : messages) {\n    // 1. Do your work\n    persistToDatabase(msg);\n\n    // 2. Only commit after the work succeeds\n    consumer.commit("payments", msg.offset() + 1);\n}`}
      />

      <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mb-8">
        <p className="text-sm text-amber-200/80 leading-relaxed">
          <strong>Handle failures from <code>commit()</code> and <code>nack()</code>.</strong> If the broker rejects an explicit commit or nack (for example an invalid topic or an offset the group does not hold), the call throws an <code>IOException</code> instead of appearing to succeed. Treat that as "not committed": the message will be delivered again. A commit whose lease has expired, or that the current leader never granted (for example right after a leader change), fails with a message starting <code>LEASE_LOST</code>; the messages will be delivered again. To set a group's offset without acknowledging messages, use <code>setCommittedOffset(topic, offset)</code>. Temporary <code>NOT_LEADER</code> responses are retried for you. Auto-commit inside <code>poll()</code> is best effort and does not throw.
        </p>
      </div>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">NACK and Dead-Letter Queues</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        If a message cannot be processed, call <code>consumer.nack(topic, offset)</code> to explicitly reject it. Once the delivery count reaches the <code>maxDeliveries</code> threshold (default: 5), the broker routes the message to a Dead-Letter Queue (DLQ).
      </p>
      <CodeBlock 
        language="java"
        code={`try {\n    processOrder(msg);\n    consumer.commit("orders", msg.offset() + 1);\n} catch (UnprocessableMessageException e) {\n    boolean routedToDlq = consumer.nack("orders", msg.offset());\n    if (routedToDlq) {\n        alertOncall("Poison pill sent to DLQ");\n    }\n}`}
      />

      <h3 className="text-xl font-semibold text-slate-200 mt-6 mb-3">Leader changes do not lose delivery counts or duplicate dead letters</h3>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Moving a message to the DLQ takes two steps: write it to the DLQ topic, then move the group past it. The broker can fail between the two,
        and the delivery count used to live only in the leader's memory. Both are now handled:
      </p>
      <ul className="list-disc list-inside text-slate-300 space-y-2 mb-4 ml-2">
        <li><strong>Each dead-letter write is numbered</strong>, using an id built from the group and the topic, and the source offset as the sequence. If the new leader repeats the write after a failover, it is recognised as a repeat, so the DLQ holds the message once.</li>
        <li><strong>A dead-lettered message is never delivered again.</strong> The record of that numbered write tells the broker the message was already dead-lettered, so it skips that offset and moves the group past it, even when the second step was lost.</li>
        <li><strong>Delivery counts are replicated.</strong> Each count change is written through the Raft log, every broker keeps the counts in memory, and a new leader starts from them. A message that was delivered three times before the leader failed still has three deliveries behind it afterwards.</li>
      </ul>
      <p className="text-slate-300 mb-8 leading-relaxed">
        Counts are held in memory on each broker. A broker that catches up through a snapshot receives them from the leader, so it keeps the counts too. They are not written to disk, so when the whole cluster restarts, the counts for messages still in flight begin again at zero.
        The cost is a few extra delivery attempts, never a lost or duplicated message.
      </p>

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Ordering Guarantee</h2>
      <p className="text-slate-300 mb-8 leading-relaxed">
        Messages within a single topic are strictly ordered by offset. The broker assigns offsets sequentially and atomically. There is no out-of-order delivery within a topic.
      </p>
    </div>
  );
}
