<?xml version="1.0" encoding="utf-8"?>
<Mod id="jack-clover-map" version="2.2" xmlns="ModInfo">
	<Properties>
		<Name>Six-Leaf Clover</Name>
		<Description>One continent, shattered into six identical islands ringing a contested centre. Every petal carries a full mix of all five biomes. The centre is Distant Lands for all six players at once, so it is the only source of treasure resources and everyone has an equal claim. Built for exactly 6 players on Large or Huge.</Description>
		<Authors>Jack</Authors>
		<Package>Mod</Package>
	</Properties>

	<Dependencies>
		<Mod id="base-standard" title="LOC_MODULE_BASE_STANDARD_NAME"/>
	</Dependencies>

	<ActionCriteria>
		<Criteria id="always">
			<AlwaysMet></AlwaysMet>
		</Criteria>
	</ActionCriteria>

	<ActionGroups>
		<!-- SHELL scope only. config.xml writes to the Maps table, which lives in
		     the frontend/configuration database. That table does NOT exist in the
		     gameplay database, so loading this file in game scope makes the write
		     fail and trips "Content Configuration Validation Failed". -->
		<ActionGroup id="clover-shell" scope="shell" criteria="always">
			<Actions>
				<UpdateDatabase>
					<Item>config/config.xml</Item>
				</UpdateDatabase>
				<!-- The Maps row points at maps/clover-map.js. The frontend
				     validates that path while checking your setup configuration,
				     so the file has to be importable in SHELL scope too - not
				     just in game scope. Without this the row registers fine (no
				     database error) but validation fails when the shell tries to
				     resolve the script. -->
				<ImportFiles>
					<Item>maps/clover-map.js</Item>
				</ImportFiles>
			</Actions>
		</ActionGroup>

		<!-- GAME scope: the map script only. No database work here. -->
		<ActionGroup id="clover-game" scope="game" criteria="always">
			<Actions>
				<ImportFiles>
					<Item>maps/clover-map.js</Item>
				</ImportFiles>
			</Actions>
		</ActionGroup>
	</ActionGroups>
</Mod>
