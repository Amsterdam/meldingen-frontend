import type { AuthOptions } from 'next-auth'
import type { JWT } from 'next-auth/jwt'

import AzureAD from 'next-auth/providers/azure-ad'
import KeycloakProvider from 'next-auth/providers/keycloak'

import { reportError } from '~/app/_utils/errorReporting/report'

const isEntraAuthEnabled =
  Boolean(process.env.ENTRA_CLIENT_ID) &&
  Boolean(process.env.ENTRA_CLIENT_SECRET) &&
  Boolean(process.env.ENTRA_TENANT_ID)

/**
 * We cannot store the refresh token for Entra because it is bigger than 4kb combined with the access token.
 * For this reason the user gets logged out after the access token expires.
 * We should store the refresh token in a different secure storage, like a database through the backend.
 * For now, the user has to log in every 90 minutes (default access token lifetime).
 * https://gemeente-amsterdam.atlassian.net/browse/SIG-6986
 **/
const shouldUseRefreshToken = !isEntraAuthEnabled

const getDefaultRedirectUrl = (baseUrl: string) => {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/^\/+|\/+$/g, '')

  return `${baseUrl}${basePath ? `/${basePath}` : ''}`
}

const envVars = {
  clientId: isEntraAuthEnabled ? process.env.ENTRA_CLIENT_ID : process.env.KEYCLOAK_CLIENT_ID,
  clientSecret: isEntraAuthEnabled ? process.env.ENTRA_CLIENT_SECRET : process.env.KEYCLOAK_CLIENT_SECRET,
  tokenUrl: isEntraAuthEnabled ? process.env.ENTRA_TOKEN_URL : process.env.KEYCLOAK_TOKEN_URL,
}

/**
 * Takes a token, and returns a new token with updated
 * `accessToken`, `accessTokenExpiresAt`, `refreshToken` and `refreshTokenExpiresAt` when an error occurs,
 * returns the old token and an error property
 */
const refreshAccessToken = async (token: JWT) => {
  try {
    // refreshTokenExpiresAt is Keycloak-specific
    if (token.refreshTokenExpiresAt && Date.now() > token.refreshTokenExpiresAt)
      throw new Error('Refresh token expired')

    const { clientId, clientSecret, tokenUrl } = envVars

    const response = await fetch(tokenUrl, {
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken || '',
      }),
      cache: 'no-store',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      method: 'POST',
    })

    // Throw a new error instead of the response body, which can contain token details
    if (!response.ok) throw new Error(`Token refresh failed with status ${response.status}`)

    const refreshedTokens = await response.json()

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      accessTokenExpiresAt: Date.now() + refreshedTokens.expires_in * 1000,
      error: undefined,
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken, // Fall back to old refresh token
      refreshTokenExpiresAt:
        refreshedTokens.refresh_expires_in && Date.now() + refreshedTokens.refresh_expires_in * 1000,
    }
  } catch (error) {
    reportError(error, { message: 'Failed to refresh access token' })

    return {
      ...token,
      error: 'RefreshAccessTokenError',
    }
  }
}

const getProviders = () => {
  if (isEntraAuthEnabled) {
    return [
      AzureAD({
        authorization: {
          params: {
            scope: `openid email ${process.env.ENTRA_CLIENT_ID}/.default offline_access`,
          },
        },
        clientId: process.env.ENTRA_CLIENT_ID,
        clientSecret: process.env.ENTRA_CLIENT_SECRET,
        tenantId: process.env.ENTRA_TENANT_ID,
      }),
    ]
  }

  return [
    KeycloakProvider({
      authorization: {
        params: {
          scope: 'openid email profile',
        },
        url: process.env.KEYCLOAK_AUTH_URL,
      },
      clientId: process.env.KEYCLOAK_CLIENT_ID,
      clientSecret: process.env.KEYCLOAK_CLIENT_SECRET,
      issuer: process.env.KEYCLOAK_ISSUER_URL,
      jwks_endpoint: process.env.KEYCLOAK_JWKS_URL,
      token: process.env.KEYCLOAK_TOKEN_URL,
      userinfo: process.env.KEYCLOAK_USERINFO_URL,
      wellKnown: undefined,
    }),
  ]
}

// NextAuth passes either the error itself or an object with an `error` property
const getNextAuthError = (metadata: unknown) =>
  metadata && typeof metadata === 'object' && 'error' in metadata ? metadata.error : metadata

export const authOptions: AuthOptions = {
  callbacks: {
    jwt: async ({ account, token, user }) => {
      // account is only available the first time this callback is called on a new session (after the user signs in)
      if (account && user) {
        return {
          ...token,
          accessToken: account.access_token,
          // Access token expiry date in milliseconds
          accessTokenExpiresAt: account.expires_at && account.expires_at * 1000,
          error: undefined,
          refreshToken: shouldUseRefreshToken ? account.refresh_token : undefined,
          // Refresh token expiry date in milliseconds
          refreshTokenExpiresAt: account.refresh_expires_in && Date.now() + account.refresh_expires_in * 1000,
          user,
        }
      }

      // Return previous token if the access token has not expired yet
      if (token.accessTokenExpiresAt && Date.now() < token.accessTokenExpiresAt) {
        return token
      }

      // Access token has expired, try to update it
      if (shouldUseRefreshToken) {
        return refreshAccessToken(token)
      }

      // We have no valid access token. Return an error so apiClientProxy redirects to sign in
      return { ...token, error: 'AccessTokenExpired' }
    },
    redirect: async ({ baseUrl, url }) => {
      if (url === '/' || url === baseUrl || url === `${baseUrl}/`) return getDefaultRedirectUrl(baseUrl)

      // Use callback url
      if (url.startsWith('/')) return `${baseUrl}${url}`
      else if (new URL(url).origin === baseUrl) return url

      return getDefaultRedirectUrl(baseUrl)
    },
    session: async ({ session, token }) => {
      // Send properties to the client, like an access_token and user id from a provider.
      session.accessToken = token.accessToken
      session.error = token.error

      return session
    },
  },
  // Replaces NextAuth's own console logger, e.g. for failed sign-ins or unreadable session cookies
  logger: {
    error: (code, metadata) => {
      const error = getNextAuthError(metadata)

      // Keeps the error visible in the terminal when no Collector is running
      // eslint-disable-next-line no-console
      console.error(`[next-auth][error][${code}]`, error)
      reportError(error, { attributes: { 'next_auth.error_code': code } })
    },
  },
  providers: getProviders(),
}
