import * as patrol_line from './patrol_line'
import * as observation from './observation'
import * as camera_trap from './camera_trap'
import * as illegal_act from './illegal_act'
import * as fire_prevent from './fire_prevent'
import * as animal_survey from './animal_survey'
import * as habitat_log from './habitat_log'
import * as rescue_log from './rescue_log'
import * as community_mgr from './community_mgr'
import * as weather_station from './weather_station'
import * as equip_check from './equip_check'
import * as training_log from './training_log'
import * as supply_log from './supply_log'
import * as intruder_log from './intruder_log'
import * as annual_report from './annual_report'
import * as patrol_shift from './patrol_shift'
import * as species_checklist from './species_checklist'
import * as vehicle_log from './vehicle_log'

const DOMAINS = {
  patrol_line,
  observation,
  camera_trap,
  illegal_act,
  fire_prevent,
  animal_survey,
  habitat_log,
  rescue_log,
  community_mgr,
  weather_station,
  equip_check,
  training_log,
  supply_log,
  intruder_log,
  annual_report,
  patrol_shift,
  species_checklist,
  vehicle_log,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
