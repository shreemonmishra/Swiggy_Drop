import { Link } from 'react-router-dom'
export default function NotFound() { return <div className="page-container not-found"><span>🍴</span><h1>That page took a wrong turn.</h1><p>Let’s get you back to the good stuff.</p><Link className="button button-dark" to="/">Go home</Link></div> }
