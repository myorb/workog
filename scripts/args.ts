/** The values of a "--name=a,b" command-line argument, as fetch.ts and alert.ts take them. */
export const listArg = (args: string[], name: string) =>
  new Set(args.filter((a) => a.startsWith(`--${name}=`)).flatMap((a) => a.slice(name.length + 3).split(",")).filter(Boolean));
