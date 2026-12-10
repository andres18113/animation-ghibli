import { Config } from "@remotion/cli/config";

// Deterministic, reproducible render settings for the Ghibli Explorer film.
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setCodec("h264");
Config.setCrf(16);
Config.setPixelFormat("yuv420p");
Config.setChromiumOpenGlRenderer("swangle");
Config.setConcurrency(12);
