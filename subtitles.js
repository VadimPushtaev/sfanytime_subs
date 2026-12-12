globalThis.sfLocalSubtitles = (() => {
  const timestamp = "(\\d{1,3}:[0-5]\\d:[0-5]\\d[,.]\\d{3})";
  const cueTiming = new RegExp(`^\\s*${timestamp}\\s*-->\\s*${timestamp}(?:\\s|$)`);

  function toSeconds(stamp) {
    const [hours, minutes, seconds, milliseconds] = stamp.split(/[:,.]/).map(Number);
    return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000;
  }

  function decode(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder("utf-16le").decode(bytes);
    if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder("utf-16be").decode(bytes);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1251").decode(bytes);
    }
  }

  function parseSRT(text) {
    const cues = [];
    for (const block of text.replace(/\r\n?/g, "\n").trim().split(/\n(?:[ \t]*\n)+/)) {
      const lines = block.split("\n");
      const timingLine = /^\s*\d+\s*$/.test(lines[0]) ? 1 : 0;
      const timing = lines[timingLine]?.match(cueTiming);
      if (!timing) continue;

      const start = toSeconds(timing[1]);
      const end = toSeconds(timing[2]);
      const caption = lines.slice(timingLine + 1).join("\n")
        .replace(/<\/?(?:i|b|u|s|font)(?:\s[^>]*)?>|\{\\an[1-9]\}/gi, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .trim();
      if (end > start && caption) cues.push({ start, end, caption });
    }
    return cues.sort((first, second) => first.start - second.start);
  }

  function makeTimeline(cues) {
    let latestEnd = 0;
    const endTimes = cues.map(({ end }) => {
      latestEnd = Math.max(latestEnd, end);
      return latestEnd;
    });

    return (time) => {
      let first = 0;
      let last = endTimes.length;
      while (first < last) {
        const middle = Math.floor((first + last) / 2);
        if (endTimes[middle] <= time) first = middle + 1;
        else last = middle;
      }

      const active = [];
      for (let index = first; index < cues.length && cues[index].start <= time; index++) {
        if (time < cues[index].end) active.push(cues[index].caption);
      }
      return active.join("\n");
    };
  }

  return { decode, parseSRT, makeTimeline };
})();
