import { Component } from 'react';

// Evita que un error en una pantalla deje toda la app en blanco.
export default class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { fallo: false }; }
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(error) { console.error('Error en pantalla del panel:', error); }
  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <main className="app-content eb">
        <div className="eb-caja" role="alert">
          <p className="eb-texto">Esta pantalla tuvo un problema. Vuelve a cargar la página.</p>
          <button type="button" className="ui-btn ui-btn--principal" onClick={() => window.location.reload()}>
            Volver a cargar
          </button>
        </div>
      </main>
    );
  }
}
