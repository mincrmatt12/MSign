import {createRoot} from 'react-dom/client'
import React from 'react'
import {Navbar, Nav, Container, Row, Col, Card, Alert} from 'react-bootstrap'
import {Router, Route, Link, useRoute} from 'wouter'

import GlobalPane from "./pane/global"
import TransitPane from "./pane/transit"
import WeatherPane from "./pane/weather"
import ApiPane from "./pane/apikeys"
import ScCfgPane from "./pane/sc"
import UpdatePane from "./pane/upd"
import ModelPane from "./pane/model"
import CfgPullPane from "./pane/cfgpull"
import RawPane from "./pane/raw"
import ParcelsPane from "./pane/parcels"
import OctoprintPane from "./pane/octoprint"
import WifiPane from "./pane/wifiadv"

import ConfigContext from "./ctx"
import BackendVersionContext from "./ver"

import * as _ from 'lodash-es';

function NavLink({to, children}) {
	const [active] = useRoute(to);
	return <Link href={to} asChild><Nav.Link active={active}>{children}</Nav.Link></Link>;
}

function App() {
	const [loading, setLoading] = React.useState(true);
	const [dirty, setDirty] = React.useState(false);
	const [error, setError] = React.useState(false);
	const [cfg, setCfg] = React.useState({});
	const [fetchedVer, setFetchedVer] = React.useState("cfgserver");
	const [sleep, setSleep] = React.useState(false);

	React.useEffect(() => {
		fetch("/a/conf.json") 
			.then((resp) => {
				if (resp.ok) {
					return resp.json();
				}
				throw new Error("invalid response");
			})
			.then((dat) => {
				setCfg(dat);
				setLoading(false);
			})
			.catch(() => {
				setError(true);
				setLoading(false);
			});
	}, []);

	React.useEffect(() => {
		fetch("/a/sleep")
			.then((resp) => resp.text())
			.then((dat) => setSleep(dat == "true"))
			.catch(() => {});
	}, []);

	React.useEffect(() => {
		fetch("/a/version")
			.then((resp) => {
				if (resp.headers.get("Content-Type").startsWith("text/html")) return "cfgserver";
				if (resp.ok) {
					return resp.text();
				}
			})
			.then((text) => {setFetchedVer(text);})
			.catch(() => {});
	}, []);

	const saveConfig = () => {
		fetch("/a/conf.json", {
			body: JSON.stringify(cfg),
			method: "POST"
		}).then((resp) => {
			if (!resp.ok) alert("couldn't save...");
			else {
				alert("saved config");
				setDirty(false);
			}
		});
	};

	const nextSleepState = !sleep;

	const toggleSleep = () => {
		const url = nextSleepState ? "/a/sleepOn" : "/a/sleepOff";
		fetch(url, {method: "POST"})
			.then((resp) => {
				if (!resp.ok) alert("failed to sleep");
				else setSleep(nextSleepState);
			});
	};

	return (
		<Router>
			<Navbar variant="dark" bg="dark" expand="sm">
				<Container fluid>
					<Navbar.Brand>msign control panel</Navbar.Brand>
					<Nav variant="pills">
						<Nav.Item>
							<Nav.Link eventKey={1} href="#" disabled={!dirty} active={false} onClick={() => {saveConfig();}}>save</Nav.Link>
						</Nav.Item>
						<Nav.Item>
							<Nav.Link eventKey={2} href="#" disabled={loading} active={false} onClick={toggleSleep}>{nextSleepState ? "sleep" : "unsleep"}</Nav.Link>
						</Nav.Item>
						<Nav.Item>
							<Nav.Link eventKey={3} href="#" active={false} onClick={() => {fetch("/a/reboot");}}>reboot</Nav.Link>
						</Nav.Item>
					</Nav>
				</Container>
			</Navbar>

			<Container className="contbrd">
				<Row>
					<Col sm="4" md="3" lg="2" className="mb-2">
						<Card bg="dark">
							<Nav variant="pills" className="flex-column msign-left-nav">
								<NavLink to="/">global</NavLink>
								<NavLink to="/wifi">wifi</NavLink>
								<NavLink to="/ttc">transit</NavLink>
								<NavLink to="/weather">weather</NavLink>
								<NavLink to="/apikey">apikeys</NavLink>
								<NavLink to="/sccfg">sccfg</NavLink>
								<NavLink to="/model">model</NavLink>
								<NavLink to="/parcels">parcels</NavLink>
								<NavLink to="/octoprint">octoprint</NavLink>
								<NavLink to="/cfgpull">cfgpull</NavLink>
								<NavLink to="/upd">sysupdate</NavLink>
								<hr className="hr-darkgray my-1" />
								<NavLink to="/raw">raw</NavLink>
							</Nav>
						</Card>
					</Col>
					<BackendVersionContext.Provider value={fetchedVer}>
						<Col sm="8" md="9" lg="10" className="mb-2">
							{error ? <Alert variant='warning'>failed to load config; running in test mode -- no changes will be saved.</Alert> : ""}
							{loading ? <Alert variant='info'>loading...</Alert> : <ConfigContext.Provider value={[cfg, (path, value) => {
								if (path === "*") {
									setCfg(value);
								}
								else {
									if (value instanceof Function) {
										value = value(_.get(cfg, path));
									}
									setCfg(_.setWith(_.clone(cfg), path, value, _.clone));
								}
								setDirty(true);
							}]}>
								<Route path="/">
									<GlobalPane  />
								</Route>
								<Route path="/ttc">
									<TransitPane />
								</Route>
								<Route path="/weather">
									<WeatherPane />
								</Route>
								<Route path="/apikey">
									<ApiPane     />
								</Route>
								<Route path="/sccfg">
									<ScCfgPane   />
								</Route>
								<Route path="/model">
									<ModelPane   />
								</Route>
								<Route path="/parcels">
									<ParcelsPane />
								</Route>
								<Route path="/wifi">
									<WifiPane />
								</Route>
								<Route path="/cfgpull">
									<CfgPullPane />
								</Route>
								<Route path="/octoprint">
									<OctoprintPane />
								</Route>
								<Route path="/upd" component={UpdatePane} />
								<Route path="/raw" component={RawPane} />
							</ConfigContext.Provider>}
						</Col>
					</BackendVersionContext.Provider>
				</Row>
			</Container>
		</Router>
	);
}

createRoot(document.getElementById("mount")).render(<App />);
