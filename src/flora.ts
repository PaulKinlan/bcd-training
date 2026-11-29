const encoder = new TextEncoder();

const pipeInto = async (
  from: ReadableStream<Uint8Array>,
  controller: ReadableStreamDefaultController<Uint8Array>,
): Promise<void> => {
  const reader = from.getReader();

  return reader.read().then(function process(result): Promise<void> | void {
    if (result.done) {
      return;
    }
    const value = result.value;
    if (value && value.byteLength > 0) {
      controller.enqueue(value);
    }
    return reader.read().then(process);
  });
};

const enqueueItem = async (
  val: unknown,
  controller: ReadableStreamDefaultController<Uint8Array>,
): Promise<void> => {
  if (val instanceof ReadableStream) {
    await pipeInto(val, controller);
  } else if (val instanceof Promise) {
    const newVal = await val;

    if (newVal instanceof ReadableStream) {
      await pipeInto(newVal, controller);
    } else {
      await enqueueItem(newVal, controller);
    }
  } else {
    if (Array.isArray(val)) {
      for (const item of val) {
        await enqueueItem(item, controller);
      }
    } else if (val !== null && val !== undefined && val !== false && val !== "") {
      controller.enqueue(encoder.encode(String(val)));
    }
  }
};

export default function template(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<ReadableStream<Uint8Array>> {
  return Promise.resolve(new ReadableStream<Uint8Array>({
    start(controller) {
      async function push() {
        let i = 0;
        while (i < values.length) {
          const html = strings[i];
          controller.enqueue(encoder.encode(html));
          await enqueueItem(values[i], controller);

          i++;
        }
        controller.enqueue(encoder.encode(strings[i]));
        controller.close();
      }

      push();
    },
  }));
}
