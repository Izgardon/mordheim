"""Campaign views, one module per concern; every view under campaigns/<id>/ derives from CampaignScopedView
(views/base.py) except the players list (PERF-41)."""

from .campaign_charts import CampaignChartDetailView, CampaignChartOrderView, CampaignChartsView
from .campaign_rules import CampaignRuleDetailView, CampaignRuleOrderView, CampaignRulesView
from .campaigns import (
    CampaignArchiveView,
    CampaignDetailView,
    CampaignJoinCodeView,
    CampaignListCreateView,
    CampaignRestoreView,
    JoinCampaignView,
)
from .chat import CampaignChatReadView, CampaignMessageDetailView, CampaignMessagesView
from .content import (
    CampaignCommonRulesView,
    CampaignHouseRuleDetailView,
    CampaignHouseRulesView,
)
from .encampments import (
    CampaignEncampmentDetailView,
    CampaignEncampmentGroupDetailView,
    CampaignEncampmentGroupsView,
    CampaignEncampmentsView,
    EncampmentGiveUpView,
    EncampmentRazeView,
    EncampmentTakeView,
)
from .locations import (
    CampaignLocationDetailView,
    CampaignLocationGroupDetailView,
    CampaignLocationGroupsView,
    CampaignLocationsView,
)
from .maps import (
    CampaignMapView,
    DistrictGiveUpView,
    DistrictTakeView,
    MapConnectionDetailView,
    MapConnectionsView,
    MapDistrictDetailView,
    MapDistrictsView,
    MapImageView,
    MapResetView,
)
from .members import (
    CampaignLeaveView,
    CampaignMemberPermissionsView,
    CampaignMemberRemovalPreviewView,
    CampaignMemberRemoveView,
    CampaignMemberRoleView,
    CampaignMembersView,
    CampaignOwnershipView,
    CampaignPermissionsView,
)
from .overview import (
    CampaignActiveBattleCancelView,
    CampaignActiveBattlesView,
    CampaignBattleHistoryView,
    CampaignBattleRecordView,
    CampaignChronicleView,
    CampaignPlayersView,
    CampaignSearchView,
    CampaignTopKillersView,
)
from .resources import CampaignResourcesView

__all__ = [
    "CampaignActiveBattleCancelView",
    "CampaignActiveBattlesView",
    "CampaignArchiveView",
    "CampaignBattleHistoryView",
    "CampaignBattleRecordView",
    "CampaignChronicleView",
    "CampaignChatReadView",
    "CampaignCommonRulesView",
    "CampaignDetailView",
    "CampaignEncampmentDetailView",
    "CampaignEncampmentGroupDetailView",
    "CampaignEncampmentGroupsView",
    "CampaignEncampmentsView",
    "EncampmentGiveUpView",
    "EncampmentRazeView",
    "EncampmentTakeView",
    "CampaignMapView",
    "DistrictGiveUpView",
    "DistrictTakeView",
    "MapConnectionDetailView",
    "MapConnectionsView",
    "MapDistrictDetailView",
    "MapDistrictsView",
    "MapImageView",
    "MapResetView",
    "CampaignHouseRuleDetailView",
    "CampaignHouseRulesView",
    "CampaignJoinCodeView",
    "CampaignLeaveView",
    "CampaignListCreateView",
    "CampaignLocationDetailView",
    "CampaignLocationGroupDetailView",
    "CampaignLocationGroupsView",
    "CampaignLocationsView",
    "CampaignMemberPermissionsView",
    "CampaignMemberRemovalPreviewView",
    "CampaignMemberRemoveView",
    "CampaignMemberRoleView",
    "CampaignMembersView",
    "CampaignMessageDetailView",
    "CampaignMessagesView",
    "CampaignOwnershipView",
    "CampaignPermissionsView",
    "CampaignPlayersView",
    "CampaignResourcesView",
    "CampaignRestoreView",
    "CampaignChartDetailView",
    "CampaignChartOrderView",
    "CampaignChartsView",
    "CampaignRuleDetailView",
    "CampaignRuleOrderView",
    "CampaignRulesView",
    "CampaignSearchView",
    "CampaignTopKillersView",
    "JoinCampaignView",
]
