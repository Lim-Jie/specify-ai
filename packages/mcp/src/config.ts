type Config = {
  token: string;
  project: string;
  baseUrl: string;
};

export function loadConfig(): Config {
  const token = process.env.SPECIFY_TOKEN;
  const project = process.env.SPECIFY_PROJECT;
  const baseUrl = process.env.SPECIFY_URL;

  if (!token) {
    process.stderr.write(
      "Error: SPECIFY_TOKEN environment variable is required.\n",
    );
    process.exit(1);
  }

  if (!project) {
    process.stderr.write(
      "Error: SPECIFY_PROJECT environment variable is required.\n",
    );
    process.exit(1);
  }

  if (!baseUrl) {
    process.stderr.write(
      "Error: SPECIFY_URL environment variable is required.\n",
    );
    process.exit(1);
  }

  return { token, project, baseUrl };
}
