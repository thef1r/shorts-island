const params = new URLSearchParams(location.search);

const videoId = params.get("v");

let player = null;
let ready = false;

const validVideo = /^[a-zA-Z0-9_-]{11}$/.test(
  videoId || ""
);

function send(type, payload = {}) {
  if (window.parent === window) return;

  window.parent.postMessage({
    channel: "shorts-island",
    type,
    ...payload
  }, "*");
}

function sendState() {
  if (!player || !ready) return;

  try {
    send("state", {
      time: player.getCurrentTime(),
      duration: player.getDuration(),
      state: player.getPlayerState(),
      rate: player.getPlaybackRate()
    });
  } catch {
    // Плеер ещё не готов.
  }
}

window.onYouTubeIframeAPIReady = () => {
  if (!validVideo) {
    document.getElementById("error").textContent =
      "Некорректный идентификатор видео";

    send("error", {
      code: 2
    });

    return;
  }

  player = new YT.Player("player", {
    width: "100%",
    height: "100%",

    videoId,

    playerVars: {
      autoplay: 0,
      controls: 1,
      playsinline: 1,
      rel: 0,
      enablejsapi: 1,
      origin: location.origin
    },

    events: {
      onReady() {
        ready = true;

        send("ready", {
          videoId
        });

        sendState();
      },

      onStateChange(event) {
        sendState();

        if (event.data === YT.PlayerState.ENDED) {
          send("ended");
        }
      },

      onPlaybackRateChange() {
        sendState();
      },

      onAutoplayBlocked() {
        send("autoplay-blocked");
      },

      onError(event) {
        send("error", {
          code: event.data
        });
      }
    }
  });
};

window.addEventListener("message", event => {
  if (event.source !== window.parent) return;

  if (!event.origin.startsWith("chrome-extension://")) {
    return;
  }

  const message = event.data;

  if (message?.channel !== "shorts-island-control") {
    return;
  }

  if (!ready || !player) return;

  switch (message.command) {
    case "play":
      player.playVideo();
      break;

    case "pause":
      player.pauseVideo();
      break;

    case "volume":
      player.setVolume(
        Math.max(
          0,
          Math.min(100, Number(message.value) || 0)
        )
      );
      break;

    case "seek": {
      const time = Number(message.value);

      if (Number.isFinite(time) && time >= 0) {
        player.seekTo(time, true);
      }
      break;
    }

    case "state":
      sendState();
      break;
  }
});

setInterval(sendState, 150);