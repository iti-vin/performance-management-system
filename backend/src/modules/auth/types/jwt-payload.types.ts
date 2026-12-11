/** The claims inside an access token. */
export interface JwtPayload {
  sub: string;
  email?: string;
  username?: string;
  type: string;
  /** The password version at sign time. A token of an older password is refused. */
  pv?: string;
  /** A remembered session: it lasts seven days and is never renewed. */
  rem?: boolean;
}
