import { Link } from "react-router";
import { city } from "../data/content";
import { PageMeta } from "../shared/PageMeta";

export default function About() {
  return (
    <div className="container prose-page">
      <PageMeta
        title="关于与资料政策 · 时光地图"
        description="了解时光地图的资料来源、年代与媒体政策。"
      />
      <p className="section-kicker">{city.name}城市档案</p>
      <h1>关于时光地图</h1>
      <p className="intro-copy">
        时光地图把地点作为城市历史的入口。按时间查阅{city.name}
        的建筑、街道、公共设施和遗址。
      </p>
      <h2>资料与核验</h2>
      <p>
        档案优先采用政府机构、博物馆和原始档案发布的资料，必要时引用有明确出处的媒体报道。每条事件都附出处，详情页标出机构、核阅日期与原文链接。欢迎通过项目仓库的议题功能提交有依据的更正。
      </p>
      <h2>年代与位置</h2>
      <p>
        时间线按资料能够支持的精度标记年份、约略年代或日期范围，资料不足时标为「年代待核实」。探索页按名录、事件与影像所记载的年份筛选年代。街区可用参考点指示，详情页会标出点位出处。
      </p>
      <p>
        未接入完整地图时，地点索引提供已核对的高德地点链接。点击外链或选择「站内预览高德地图」后才会连接高德。地图预览只发送所选的公开点位编号，不传递站内搜索词。「高德搜同名」用档案名称和城市搜索，结果不代表历史位置。多点联动、路况、定位及站内算路需配置高德
        Web Key 与安全代理。
      </p>
      <h2>图片许可</h2>
      <p>
        只有确认重用许可、作者、权利归属与署名要求的图片才会收录展示。出处链接可用于查阅原始页面，其中的图像许可须单独核对。
      </p>
      <h2>城市资料包</h2>
      <p>
        JSON
        包含地点、事件、影像编目、专题和各条资料的出处。影像文件的复用条件见各自的许可记录。
      </p>
      <p>
        <a
          className="text-link"
          href={`${import.meta.env.BASE_URL}data/${city.id}.json`}
          download
        >
          下载{city.name}城市资料（JSON）
        </a>
      </p>
      <p>
        <Link className="text-link" to="/research">
          查看史料研究与关系数据
        </Link>
      </p>
      <Link className="text-link" to="/">
        返回探索
      </Link>
    </div>
  );
}
