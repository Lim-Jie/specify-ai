import { SOURCE_URL } from "@/app/_constants/app";

/** Downloads the source and enters its folder, which git names after the repository. */
export const CLONE_COMMAND = `git clone ${SOURCE_URL}.git\ncd ${SOURCE_URL.split("/").at(-1)}`;
