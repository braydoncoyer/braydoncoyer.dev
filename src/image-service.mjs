import sharpService from "astro/assets/services/sharp";
import sharp from "sharp";

export default {
  ...sharpService,
  async transform(input, options, config, logger) {
    const result = await sharpService.transform(input, options, config, logger);
    if (result.data.byteLength <= input.byteLength) return result;
    const inputFormat = (await sharp(input).metadata()).format;
    if (result.format !== inputFormat) return result;
    return { data: input, format: inputFormat };
  },
};
