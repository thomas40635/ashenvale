// Garde-fou de l'écran de run : une erreur de rendu affiche deux sorties au lieu d'une page vide.
import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Button } from '../../components/Button'
import { Stamp } from './Stamp'
import styles from './ScreenGuard.module.css'

export interface ScreenGuardProps {
  children: ReactNode
  /** Efface la sauvegarde et revient au titre. */
  onAbandon: () => void
  /** Revient au titre en gardant la sauvegarde. */
  onTitle: () => void
}

interface GuardState {
  failed: boolean
}

export class ScreenGuard extends Component<ScreenGuardProps, GuardState> {
  state: GuardState = { failed: false }

  static getDerivedStateFromError(): GuardState {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Écran de run en erreur', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className={styles.screen} role="alert">
        <Stamp size="md" tone="rouge" as="h2">
          Oups
        </Stamp>
        <p className={styles.text}>Cet écran n’a pas pu s’afficher.</p>
        <div className={styles.actions}>
          <Button size="lg" onClick={this.props.onTitle}>
            Titre
          </Button>
          <Button size="lg" variant="ghost" onClick={this.props.onAbandon}>
            Abandonner la partie
          </Button>
        </div>
      </div>
    )
  }
}
