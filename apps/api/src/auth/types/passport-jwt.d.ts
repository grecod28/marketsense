// Minimal ambient types for `passport-jwt`, which ships without TypeScript
// declarations (and the project keeps its installed dependency set). Only the
// API used by JwtStrategy is declared.
declare module 'passport-jwt' {
  export type JwtFromRequestFunction = (request: unknown) => string | null;

  export interface StrategyOptions {
    jwtFromRequest: JwtFromRequestFunction;
    secretOrKey?: string | Buffer;
    secretOrKeyProvider?: (
      request: unknown,
      rawJwtToken: string,
      done: (error: Error | null, secret: string | Buffer) => void,
    ) => void;
    issuer?: string | string[];
    audience?: string | string[];
    algorithms?: string[];
    ignoreExpiration?: boolean;
    jsonWebTokenOptions?: Record<string, unknown>;
  }

  export type VerifiedCallback = (
    error: Error | null,
    user?: unknown,
    info?: unknown,
  ) => void;

  export class Strategy {
    constructor(
      options: StrategyOptions,
      verify?: (
        request: unknown,
        payload: unknown,
        done: VerifiedCallback,
      ) => void,
    );
  }

  export const ExtractJwt: {
    fromAuthHeaderAsBearerToken(): JwtFromRequestFunction;
    fromHeader(headerName: string): JwtFromRequestFunction;
    fromAuthHeaderWithScheme(authScheme: string): JwtFromRequestFunction;
    fromBodyField(fieldName: string): JwtFromRequestFunction;
    fromExtractors(
      extractors: JwtFromRequestFunction[],
    ): JwtFromRequestFunction;
    fromUrlQueryParameter(paramName: string): JwtFromRequestFunction;
  };
}
